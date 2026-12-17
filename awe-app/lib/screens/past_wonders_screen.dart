import 'package:cached_network_image/cached_network_image.dart';
import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:awe/data/wonder_categories.dart';
import 'package:awe/models/wonder.dart';
import 'package:awe/screens/wonder_reader_screen.dart';
import 'package:awe/services/collection_service.dart';
import 'package:awe/services/premium_service.dart';
import 'package:awe/services/wonder_user_service.dart';
import 'package:awe/theme.dart';

class PastWondersScreen extends StatefulWidget {
  const PastWondersScreen({super.key});

  @override
  State<PastWondersScreen> createState() => _PastWondersScreenState();
}

class _PastWondersScreenState extends State<PastWondersScreen> {
  static const _pageSize = 20;
  // A category-filtered page can come back mostly (or entirely) filtered
  // out — this caps how many raw pages one _loadMore() call will fetch
  // while hunting for more matches, so a rare category can't spin through
  // the whole archive in one tap.
  static const _maxFetchAttemptsPerLoad = 6;
  static const _autoLoadThreshold = 8;

  final _db = FirebaseFirestore.instance;
  final _scrollController = ScrollController();

  final List<Wonder> _wonders = [];
  DocumentSnapshot<Map<String, dynamic>>? _cursor;
  bool _hasMore = true;
  bool _isLoading = true;
  bool _isLoadingMore = false;
  bool _sortDescending = true;
  WonderCategory? _categoryFilter;
  Set<String> _keptIds = {};

  @override
  void initState() {
    super.initState();
    _scrollController.addListener(_onScroll);
    _bootstrap();
  }

  @override
  void dispose() {
    _scrollController.dispose();
    super.dispose();
  }

  String _localDayKey() {
    final now = DateTime.now();
    final mm = now.month.toString().padLeft(2, '0');
    final dd = now.day.toString().padLeft(2, '0');
    return '${now.year}-$mm-$dd';
  }

  Future<void> _bootstrap() async {
    await _loadPage(reset: true);
    final userState = await WonderUserService().getState();
    if (mounted) setState(() => _keptIds = userState.savedWonderIds.toSet());
  }

  Future<void> _loadPage({bool reset = false, int minCount = 0}) async {
    if (reset) {
      setState(() {
        _isLoading = true;
        _wonders.clear();
        _cursor = null;
        _hasMore = true;
      });
    }
    await _fetchNextRaw();
    // A sort-direction flip resets pagination to page one — without this,
    // switching from a scrolled-down "Newest first" list to "Oldest first"
    // would visibly shrink back down to a single page, which reads as a
    // bug even though it's just pagination restarting. Refetch enough
    // pages to match however much was loaded before the toggle.
    while (_hasMore && _wonders.length < minCount) {
      await _fetchNextRaw();
    }
    if (mounted) setState(() => _isLoading = false);
    _maybeAutoLoadMore();
  }

  /// Fetches one raw page in current sort order, date-bounded to "today or
  /// earlier" on this device. Unfiltered by category — that's applied
  /// client-side over whatever has been fetched so far (see
  /// [_filteredWonders]), which keeps every query shaped like the
  /// single-field index this collection already has, with no new composite
  /// index to deploy just for a filter chip.
  Future<int> _fetchNextRaw() async {
    if (!_hasMore) return 0;
    try {
      Query<Map<String, dynamic>> query = _db
          .collection('daily_wonders')
          .where('status', isEqualTo: 'ready')
          .where(FieldPath.documentId, isLessThanOrEqualTo: _localDayKey())
          .orderBy(FieldPath.documentId, descending: _sortDescending)
          .limit(_pageSize);
      if (_cursor != null) {
        query = query.startAfterDocument(_cursor!);
      }

      final snap = await query.get();
      final newWonders = snap.docs.map((doc) {
        final data = doc.data();
        data['id'] = doc.id;
        if (data['createdAt'] is Timestamp) {
          data['createdAt'] =
              (data['createdAt'] as Timestamp).toDate().toIso8601String();
        }
        data.remove('updatedAt');
        return Wonder.fromJson(data);
      }).toList();

      if (snap.docs.isNotEmpty) _cursor = snap.docs.last;
      _hasMore = snap.docs.length == _pageSize;
      if (mounted) {
        setState(() => _wonders.addAll(newWonders));
      } else {
        _wonders.addAll(newWonders);
      }
      return newWonders.length;
    } catch (e) {
      debugPrint('[PastWonders] page error: $e');
      _hasMore = false;
      return 0;
    }
  }

  Future<void> _loadMore() async {
    if (_isLoadingMore || !_hasMore) return;
    setState(() => _isLoadingMore = true);

    final isFiltering = _categoryFilter != null;
    var attempts = 0;
    while (_hasMore && attempts < _maxFetchAttemptsPerLoad) {
      final before = _filteredWonders.length;
      await _fetchNextRaw();
      attempts++;
      if (!isFiltering || _filteredWonders.length > before) break;
    }

    if (mounted) setState(() => _isLoadingMore = false);
  }

  void _maybeAutoLoadMore() {
    if (_hasMore && !_isLoadingMore && _filteredWonders.length < _autoLoadThreshold) {
      WidgetsBinding.instance.addPostFrameCallback((_) => _loadMore());
    }
  }

  void _onScroll() {
    if (!_scrollController.hasClients) return;
    final position = _scrollController.position;
    if (position.pixels > position.maxScrollExtent - 400) {
      _loadMore();
    }
  }

  void _toggleSort() {
    final previousCount = _wonders.length;
    setState(() => _sortDescending = !_sortDescending);
    _loadPage(reset: true, minCount: previousCount);
  }

  void _setCategoryFilter(WonderCategory? category) {
    setState(() => _categoryFilter = category);
    _maybeAutoLoadMore();
  }

  List<Wonder> get _filteredWonders {
    final category = _categoryFilter;
    if (category == null) return _wonders;
    return _wonders.where((w) => w.category == category.name).toList();
  }

  /// Reading the whole archive is Premium. A free reader can still look
  /// through it, newest first: the newest [CollectionService.freeTrail]
  /// (the Wonder Trail) read in full, older ones open as teasers, and the
  /// filters and sort stay Premium.
  bool get _locked => !PremiumService().isPremium;

  /// A story the reader kept reads in full, wherever it falls.
  bool _isTeaser(int index, Wonder wonder) =>
      _locked &&
      index >= CollectionService.freeTrail &&
      !_keptIds.contains(wonder.id);

  @override
  Widget build(BuildContext context) {
    final filtered = _filteredWonders;
    return Scaffold(
      backgroundColor: AweColors.background,
      body: _isLoading
          ? const Center(child: CircularProgressIndicator(color: AweColors.textPrimary))
          : CustomScrollView(
              controller: _scrollController,
              slivers: [
                SliverAppBar(
                  backgroundColor: AweColors.background,
                  surfaceTintColor: Colors.transparent,
                  elevation: 0,
                  pinned: true,
                  leading: IconButton(
                    icon: const Icon(Icons.arrow_back_ios_new, size: 20, color: AweColors.textPrimary),
                    onPressed: () => Navigator.of(context).maybePop(),
                  ),
                  centerTitle: true,
                  expandedHeight: 130,
                  flexibleSpace: FlexibleSpaceBar(
                    collapseMode: CollapseMode.pin,
                    background: Container(
                      color: AweColors.background,
                      padding: const EdgeInsets.only(left: 24, bottom: 16),
                      alignment: Alignment.bottomLeft,
                      child: Column(
                        mainAxisSize: MainAxisSize.min,
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            'THE ARCHIVE',
                            style: GoogleFonts.ibmPlexMono(
                              fontSize: 10.5,
                              letterSpacing: 1.8,
                              color: AweColors.deepCoral,
                            ),
                          ),
                          const SizedBox(height: 4),
                          Text(
                            'Every day, a story'.toUpperCase(),
                            style: GoogleFonts.bigShoulders(
                              fontSize: 44,
                              fontWeight: FontWeight.w900,
                              height: 0.88,
                              color: AweColors.textPrimary,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),

                // Filter chips
                if (!_locked)
                  SliverToBoxAdapter(
                    child: SizedBox(
                      height: 48,
                      child: ListView(
                        scrollDirection: Axis.horizontal,
                        padding: const EdgeInsets.symmetric(horizontal: 20),
                        children: [
                          _FilterChip(
                            label: 'All',
                            isSelected: _categoryFilter == null,
                            onTap: () => _setCategoryFilter(null),
                          ),
                          ...WonderCategory.values.map((cat) => _FilterChip(
                                label: cat.label,
                                isSelected: _categoryFilter == cat,
                                dotColor: cat.color,
                                onTap: () => _setCategoryFilter(cat),
                              )),
                        ],
                      ),
                    ),
                  ),

                if (!_locked)
                  SliverToBoxAdapter(
                    child: Padding(
                      padding: const EdgeInsets.fromLTRB(20, 8, 20, 4),
                      child: Row(
                        mainAxisAlignment: MainAxisAlignment.end,
                        children: [
                          InkWell(
                            onTap: _toggleSort,
                            borderRadius: BorderRadius.circular(8),
                            child: Padding(
                              padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 6),
                              child: Row(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  const Icon(Icons.swap_vert_rounded, size: 16, color: AweColors.textSecondary),
                                  const SizedBox(width: 4),
                                  Text(
                                    _sortDescending ? 'Newest first' : 'Oldest first',
                                    style: GoogleFonts.sourceSans3(
                                      fontSize: 12.5,
                                      fontWeight: FontWeight.w600,
                                      color: AweColors.textSecondary,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),

                if (filtered.isEmpty)
                  SliverFillRemaining(child: _buildEmptyState())
                else
                  SliverList(
                    delegate: SliverChildBuilderDelegate(
                      (context, i) {
                        final wonder = filtered[i];
                        return Padding(
                          padding: const EdgeInsets.symmetric(horizontal: 20),
                          child: Column(
                            children: [
                              _WonderRow(
                                wonder: wonder,
                                isKept: _keptIds.contains(wonder.id),
                                isLocked: _isTeaser(i, wonder),
                                onTap: () => Navigator.of(context).pushNamed(
                                    '/wonder/daily/${wonder.id}',
                                    arguments: _isTeaser(i, wonder)
                                        ? WonderReaderScreen.teaserArg
                                        : null),
                              ),
                              if (i != filtered.length - 1)
                                const Divider(height: 1, color: Color(0xFFECE3D4)),
                            ],
                          ),
                        );
                      },
                      childCount: filtered.length,
                    ),
                  ),

                if (filtered.isNotEmpty)
                  SliverToBoxAdapter(
                    child: Padding(
                      padding: const EdgeInsets.symmetric(vertical: 24),
                      child: Center(
                        child: _isLoadingMore
                            ? const SizedBox(
                                width: 20,
                                height: 20,
                                child: CircularProgressIndicator(strokeWidth: 2, color: AweColors.textPrimary),
                              )
                            : !_hasMore
                                ? Text(
                                    "That's the whole archive",
                                    style: GoogleFonts.sourceSans3(fontSize: 12.5, color: AweColors.textSecondary),
                                  )
                                : const SizedBox.shrink(),
                      ),
                    ),
                  ),
              ],
            ),
    );
  }

  Widget _buildEmptyState() {
    final isFiltered = _categoryFilter != null;
    return Center(
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 44),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              width: 96,
              height: 96,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                color: const Color(0xFFFFFDF8),
                border: Border.all(color: const Color(0xFFDDD2BF), width: 1.5),
              ),
              child: const Icon(Icons.explore_outlined, size: 44, color: AweColors.accentTerracotta),
            ),
            const SizedBox(height: 24),
            Text(
              isFiltered
                  ? 'No wonders match—yet'
                  : 'Your trail starts\ntomorrow morning',
              textAlign: TextAlign.center,
              style: GoogleFonts.newsreader(fontSize: 25, height: 1.1, color: AweColors.textPrimary),
            ),
            const SizedBox(height: 12),
            Text(
              isFiltered
                  ? 'Try a different category.'
                  : 'Open Awe each day to collect a wonder. They\'ll gather here — a trail of everywhere your curiosity has been.',
              textAlign: TextAlign.center,
              style: GoogleFonts.sourceSans3(fontSize: 14.5, height: 1.6, color: AweColors.textSecondary),
            ),
            if (!isFiltered) ...[
              const SizedBox(height: 26),
              Container(
                padding: const EdgeInsets.all(18),
                decoration: BoxDecoration(
                  border: Border.all(color: const Color(0xFFD8CDB8), width: 1.5, strokeAlign: BorderSide.strokeAlignCenter),
                  borderRadius: BorderRadius.circular(16),
                ),
                child: Row(
                  children: [
                    Column(
                      children: [
                        Text('DAY', style: GoogleFonts.ibmPlexMono(fontSize: 9, letterSpacing: 1.0, color: AweColors.accentTerracotta)),
                        Text('001', style: GoogleFonts.newsreader(fontSize: 26, height: 1, color: AweColors.textPrimary)),
                      ],
                    ),
                    const SizedBox(width: 14),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text("Tomorrow's wonder", style: GoogleFonts.newsreader(fontSize: 16, color: const Color(0xFFBDB19C))),
                          const SizedBox(height: 3),
                          Text('ARRIVES AT SUNRISE', style: GoogleFonts.ibmPlexMono(fontSize: 9.5, letterSpacing: 0.6, color: const Color(0xFFC2B69E))),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }
}

class _WonderRow extends StatelessWidget {
  final Wonder wonder;
  final bool isKept;
  final bool isLocked;
  final VoidCallback onTap;

  const _WonderRow({
    required this.wonder,
    required this.isKept,
    required this.isLocked,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    final category = WonderCategory.fromString(wonder.category);
    final date = DateTime.tryParse(wonder.id);
    const months = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
    final mon = date != null ? months[date.month - 1] : '';
    final day = date != null ? date.day.toString().padLeft(2, '0') : '';
    final year = date != null ? '${date.year}' : '';
    final location = [wonder.place.name, wonder.place.country]
        .where((s) => s.isNotEmpty)
        .join(', ');

    return InkWell(
      onTap: onTap,
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: 14),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.center,
          children: [
            SizedBox(
              width: 40,
              child: Column(
                children: [
                  Text(mon, style: GoogleFonts.ibmPlexMono(fontSize: 9.5, letterSpacing: 1.0, fontWeight: FontWeight.w600, color: category.labelColor)),
                  const SizedBox(height: 2),
                  Text(day, style: GoogleFonts.bigShoulders(fontSize: 30, height: 1, fontWeight: FontWeight.w900, color: AweColors.textPrimary)),
                  const SizedBox(height: 2),
                  Text(year, style: GoogleFonts.ibmPlexMono(fontSize: 8, letterSpacing: 0.4, color: AweColors.textSecondary)),
                ],
              ),
            ),
            const SizedBox(width: 14),
            ClipRRect(
              borderRadius: BorderRadius.circular(10),
              child: SizedBox(
                width: 56,
                height: 56,
                child: wonder.imageUrl.isNotEmpty
                    ? CachedNetworkImage(
                        imageUrl: wonder.imageUrl,
                        fit: BoxFit.cover,
                        memCacheWidth: 200,
                        placeholder: (context, url) => _categoryGradient(category),
                        errorWidget: (context, url, error) => _categoryGradient(category),
                      )
                    : _categoryGradient(category),
              ),
            ),
            const SizedBox(width: 14),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Container(
                        width: 6,
                        height: 6,
                        decoration: BoxDecoration(shape: BoxShape.circle, color: category.color),
                      ),
                      const SizedBox(width: 6),
                      Text(
                        category.label.toUpperCase(),
                        style: GoogleFonts.ibmPlexMono(
                          fontSize: 9.5,
                          letterSpacing: 0.8,
                          fontWeight: FontWeight.w600,
                          color: category.labelColor,
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 4),
                  Text(
                    wonder.title.toUpperCase(),
                    style: GoogleFonts.bigShoulders(fontSize: 22, fontWeight: FontWeight.w900, height: 0.94, color: AweColors.textPrimary),
                    maxLines: 3,
                    overflow: TextOverflow.ellipsis,
                  ),
                  if (location.isNotEmpty) ...[
                    const SizedBox(height: 4),
                    Text(
                      location.toUpperCase(),
                      style: GoogleFonts.ibmPlexMono(fontSize: 9.5, letterSpacing: 0.5, color: AweColors.textSecondary),
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                    ),
                  ],
                ],
              ),
            ),
            if (isKept) ...[
              const SizedBox(width: 8),
              const Icon(Icons.bookmark, size: 18, color: AweColors.accentGold),
            ] else if (isLocked) ...[
              const SizedBox(width: 8),
              const Icon(Icons.lock_outline, size: 18, color: AweColors.navInactive),
            ],
          ],
        ),
      ),
    );
  }

  Widget _categoryGradient(WonderCategory category) {
    return Container(
      decoration: BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [category.color.withValues(alpha: 0.4), category.color],
        ),
      ),
    );
  }
}

class _FilterChip extends StatelessWidget {
  final String label;
  final bool isSelected;
  final Color? dotColor;
  final VoidCallback onTap;

  const _FilterChip({
    required this.label,
    required this.isSelected,
    this.dotColor,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(right: 8),
      child: GestureDetector(
        onTap: onTap,
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 13, vertical: 7),
          decoration: BoxDecoration(
            color: isSelected ? AweColors.textPrimary : Colors.white,
            borderRadius: BorderRadius.circular(30),
            border: Border.all(color: isSelected ? AweColors.textPrimary : const Color(0xFFE3DCCD)),
          ),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              if (dotColor != null) ...[
                Container(
                  width: 7,
                  height: 7,
                  decoration: BoxDecoration(shape: BoxShape.circle, color: dotColor),
                ),
                const SizedBox(width: 6),
              ],
              Text(
                label,
                style: GoogleFonts.sourceSans3(
                  fontSize: 12.5,
                  fontWeight: FontWeight.w600,
                  color: isSelected ? AweColors.background : const Color(0xFF6E6557),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
