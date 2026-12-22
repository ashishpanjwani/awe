import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:awe/models/wonder.dart';
import 'package:awe/models/wonder_user_state.dart';
import 'package:awe/services/analytics_service.dart';
import 'package:awe/services/home_widget_service.dart';
import 'package:awe/services/wonder_service.dart';
import 'package:awe/services/wonder_user_service.dart';
import 'package:awe/widgets/developing_photo.dart';
import 'package:awe/widgets/story_colors.dart';
import 'package:awe/widgets/wonder_page_tint.dart';

abstract class WonderState {}

class WonderInitial extends WonderState {}

class WonderLoading extends WonderState {}

class WonderLoaded extends WonderState {
  final Wonder wonder;
  final WonderUserState userState;
  final int globalLikeCount;
  final WonderPageTint tint;

  /// Whether this is the first time today's story has been opened today —
  /// the photo develops and the masthead animates in only then. Resolved
  /// here rather than in the widgets so the page never renders a frame in
  /// the wrong state, and carried across keep/unkeep re-emits so saving a
  /// wonder doesn't replay the opening.
  final bool shouldDevelop;

  WonderLoaded(this.wonder, this.userState, this.globalLikeCount, this.tint,
      {this.shouldDevelop = false});
}

class WonderError extends WonderState {
  final String message;
  WonderError(this.message);
}

class WonderCubit extends Cubit<WonderState> {
  WonderCubit() : super(WonderInitial());

  Future<void> loadTodayWonder({bool refresh = false}) async {
    emit(WonderLoading());
    try {
      var wonder = await WonderService().getTodayWonder(refresh: refresh);
      // Streak: user showed up today
      await WonderUserService().markStreak();
      final userState = await WonderUserService().getState();
      final likeCount = await WonderUserService().getLikeCount(wonder.id);
      // Resolved before emitting, so the page renders already tinted —
      // no color snap once the screen is visible.
      final tint = await WonderPageTint.fromImageUrl(wonder.imageUrl);
      // The bottom nav's active Awe pill follows today's story colour.
      todayStoryBlock.value = tint.story.block;
      // So does the home screen widget. Not awaited: the page doesn't wait
      // on the widget.
      HomeWidgetService().updateToday(wonder, tint.story);
      final shouldDevelop = await StoryDevelopLog.claimDevelop(wonder.id);
      emit(WonderLoaded(wonder, userState, likeCount, tint,
          shouldDevelop: shouldDevelop));
      AnalyticsService().wonderOpened(wonder.id, source: 'today');
    } catch (e) {
      emit(WonderError(e.toString()));
    }
  }

  Future<void> keepWonder(Wonder wonder, {String? feeling, String? note}) async {
    final current = state;
    if (current is! WonderLoaded) return;
    await WonderUserService().keepWonder(wonder, feeling: feeling, note: note);
    final updatedState = await WonderUserService().getState();
    final likeCount = await WonderUserService().getLikeCount(wonder.id);
    emit(WonderLoaded(current.wonder, updatedState, likeCount, current.tint,
        shouldDevelop: current.shouldDevelop));
  }

  Future<void> unkeepWonder(String wonderId) async {
    final current = state;
    if (current is! WonderLoaded) return;
    await WonderUserService().unkeepWonder(wonderId);
    final updatedState = await WonderUserService().getState();
    final likeCount = await WonderUserService().getLikeCount(wonderId);
    emit(WonderLoaded(current.wonder, updatedState, likeCount, current.tint,
        shouldDevelop: current.shouldDevelop));
  }
}
