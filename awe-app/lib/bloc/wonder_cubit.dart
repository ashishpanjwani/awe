import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:awe/models/wonder.dart';
import 'package:awe/models/wonder_user_state.dart';
import 'package:awe/services/wonder_service.dart';
import 'package:awe/services/wonder_user_service.dart';
import 'package:awe/widgets/wonder_page_tint.dart';

abstract class WonderState {}

class WonderInitial extends WonderState {}

class WonderLoading extends WonderState {}

class WonderLoaded extends WonderState {
  final Wonder wonder;
  final WonderUserState userState;
  final int globalLikeCount;
  final WonderPageTint tint;
  WonderLoaded(this.wonder, this.userState, this.globalLikeCount, this.tint);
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
      wonder = await WonderService().enrichWithImage(wonder);
      // Streak: user showed up today
      await WonderUserService().markStreak();
      final userState = await WonderUserService().getState();
      final likeCount = await WonderUserService().getLikeCount(wonder.id);
      // Resolved before emitting, so the page renders already tinted —
      // no color snap once the screen is visible.
      final tint = await WonderPageTint.fromImageUrl(wonder.imageUrl);
      emit(WonderLoaded(wonder, userState, likeCount, tint));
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
    emit(WonderLoaded(current.wonder, updatedState, likeCount, current.tint));
  }

  Future<void> unkeepWonder(String wonderId) async {
    final current = state;
    if (current is! WonderLoaded) return;
    await WonderUserService().unkeepWonder(wonderId);
    final updatedState = await WonderUserService().getState();
    final likeCount = await WonderUserService().getLikeCount(wonderId);
    emit(WonderLoaded(current.wonder, updatedState, likeCount, current.tint));
  }
}
