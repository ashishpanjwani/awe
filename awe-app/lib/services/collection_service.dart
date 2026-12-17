import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:flutter/foundation.dart';
import 'package:awe/models/wonder.dart';
import 'package:awe/models/wonder_collection.dart';

class CollectionService {
  /// How many of the most recent wonders a free reader can read in full:
  /// the Wonder Trail. Older ones are Premium, and open as teasers. Same
  /// as the web's FREE_TRAIL.
  static const freeTrail = 12;

  CollectionService._();
  static final CollectionService _instance = CollectionService._();
  factory CollectionService() => _instance;

  final FirebaseFirestore _db = FirebaseFirestore.instance;
  List<WonderCollection>? _cachedCollections;

  // DateTime.now() is already the device's own local time/timezone in Dart —
  // no plugin needed. Wonder doc ids are 'YYYY-MM-DD' day keys, and some can
  // already be marked ready for a date that's "tomorrow" here but "today"
  // in a timezone further ahead (e.g. already past midnight there while
  // it's still evening in India) — this key bounds every trail/count query
  // to the reader's own local day, same as WonderService.getTodayWonder and
  // the old PastWondersScreen already did.
  String _localDayKey() {
    final now = DateTime.now();
    final mm = now.month.toString().padLeft(2, '0');
    final dd = now.day.toString().padLeft(2, '0');
    return '${now.year}-$mm-$dd';
  }

  // ── Collections ─────────────────────────────────────────────────────────

  Future<List<WonderCollection>> getCollections() async {
    if (_cachedCollections != null) return _cachedCollections!;

    try {
      final snap = await _db.collection('collections').get();

      final collections = snap.docs
          .map((doc) {
            final data = doc.data();
            data['id'] = doc.id;
            return WonderCollection.fromJson(data);
          })
          .toList()
          .reversed
          .toList();

      _cachedCollections = collections;
      debugPrint(
          '[CollectionService] Loaded ${collections.length} collections');
      return collections;
    } catch (e) {
      debugPrint('[CollectionService] Firestore error: $e');
      return [];
    }
  }

  Future<WonderCollection?> getCollectionById(String id) async {
    final collections = await getCollections();
    try {
      return collections.firstWhere((c) => c.id == id);
    } catch (_) {
      return null;
    }
  }

  // ── Wonders (from wonders/ collection ONLY) ─────────────────────────────

  Future<List<Wonder>> getWondersForCollection(
      WonderCollection collection) async {
    final wonderMap = <String, Wonder>{};

    if (collection.wonderIds.isNotEmpty) {
      final batches = _chunk(collection.wonderIds, 10);
      for (final batch in batches) {
        try {
          final snap = await _db
              .collection('wonders')
              .where(FieldPath.documentId, whereIn: batch)
              .get();
          for (final doc in snap.docs) {
            final data = doc.data();
            data['id'] = doc.id;
            if (data['createdAt'] is Timestamp) {
              data['createdAt'] =
                  (data['createdAt'] as Timestamp).toDate().toIso8601String();
            }
            data.remove('updatedAt');
            wonderMap[doc.id] = Wonder.fromJson(data);
          }
        } catch (e) {
          debugPrint('[CollectionService] Wonder fetch error: $e');
        }
      }
    }

    return collection.wonderIds
        .where((id) => wonderMap.containsKey(id))
        .map((id) => wonderMap[id]!)
        .toList();
  }

  Future<Wonder?> getWonderById(String id) async {
    try {
      final doc = await _db.collection('wonders').doc(id).get();
      if (doc.exists) {
        final data = doc.data()!;
        data['id'] = doc.id;
        if (data['createdAt'] is Timestamp) {
          data['createdAt'] =
              (data['createdAt'] as Timestamp).toDate().toIso8601String();
        }
        data.remove('updatedAt');
        return Wonder.fromJson(data);
      }
    } catch (e) {
      debugPrint('[CollectionService] getWonderById error: $e');
    }
    return null;
  }

  // ── Wonder Trail (daily wonders timeline) ───────────────────────────────

  String? _freeTrailDay;
  Future<Set<String>>? _freeTrailIds;

  /// The ids of the newest [freeTrail] wonders, which a free reader reads
  /// in full. Fetched once a day; empty when the fetch failed, and then
  /// tried again next time rather than kept.
  Future<Set<String>> freeTrailIds() {
    final day = _localDayKey();
    if (_freeTrailDay != day || _freeTrailIds == null) {
      _freeTrailDay = day;
      _freeTrailIds = getWonderTrail(limit: freeTrail).then((ws) {
        if (ws.isEmpty) _freeTrailIds = null;
        return ws.map((w) => w.id).toSet();
      });
    }
    return _freeTrailIds!;
  }

  Future<List<Wonder>> getWonderTrail({int limit = 30}) async {
    try {
      final snap = await _db
          .collection('daily_wonders')
          .where('status', isEqualTo: 'ready')
          .orderBy(FieldPath.documentId, descending: true)
          // Descending order, so "start at" today's key means "today or
          // earlier" — excludes anything already marked ready for a date
          // that hasn't arrived yet on this device.
          .startAt([_localDayKey()])
          .limit(limit)
          .get();

      return snap.docs.map((doc) {
        final data = doc.data();
        data['id'] = doc.id;
        if (data['createdAt'] is Timestamp) {
          data['createdAt'] =
              (data['createdAt'] as Timestamp).toDate().toIso8601String();
        }
        data.remove('updatedAt');
        return Wonder.fromJson(data);
      }).toList();
    } catch (e) {
      debugPrint('[CollectionService] Wonder trail error: $e');
      return [];
    }
  }

  /// Total number of published wonders — used to number the trail ("Day
  /// 89") without downloading every wonder just to count them.
  Future<int> getReadyWonderCount() async {
    try {
      final agg = await _db
          .collection('daily_wonders')
          .where('status', isEqualTo: 'ready')
          .where(FieldPath.documentId, isLessThanOrEqualTo: _localDayKey())
          .count()
          .get();
      return agg.count ?? 0;
    } catch (e) {
      debugPrint('[CollectionService] getReadyWonderCount error: $e');
      return 0;
    }
  }

  /// Returns all wonder titles from the wonders/ collection (used to exclude
  /// collection topics from daily wonder generation).
  Future<List<String>> getCollectionWonderTitles() async {
    try {
      final snap = await _db.collection('wonders').get();
      return snap.docs
          .map((doc) => (doc.data()['title'] as String?)?.trim() ?? '')
          .where((t) => t.isNotEmpty)
          .toList();
    } catch (e) {
      debugPrint('[CollectionService] getCollectionWonderTitles error: $e');
      return [];
    }
  }

  void invalidateCache() => _cachedCollections = null;

  List<List<T>> _chunk<T>(List<T> list, int size) {
    final chunks = <List<T>>[];
    for (var i = 0; i < list.length; i += size) {
      chunks.add(
          list.sublist(i, i + size > list.length ? list.length : i + size));
    }
    return chunks;
  }
}
