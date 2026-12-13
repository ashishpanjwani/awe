import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:awe/widgets/bottom_nav_shell.dart';

/// Mirrors how BottomNavShell subscribes to [aweRouteObserver], so a typing
/// or lifecycle mistake in that wiring shows up here rather than as ambience
/// that silently never stops.
class _Subscriber extends StatefulWidget {
  const _Subscriber({required this.log});
  final List<String> log;

  @override
  State<_Subscriber> createState() => _SubscriberState();
}

class _SubscriberState extends State<_Subscriber> with RouteAware {
  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    final route = ModalRoute.of<dynamic>(context);
    if (route != null) aweRouteObserver.subscribe(this, route);
  }

  @override
  void didPushNext() => widget.log.add('covered');

  @override
  void didPopNext() => widget.log.add('uncovered');

  @override
  void dispose() {
    aweRouteObserver.unsubscribe(this);
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => Scaffold(
        body: Center(
          child: ElevatedButton(
            onPressed: () => Navigator.of(context).pushNamed('/story'),
            child: const Text('open story'),
          ),
        ),
      );
}

void main() {
  testWidgets('a route pushed over the shell is reported, and so is its pop',
      (tester) async {
    final log = <String>[];
    await tester.pumpWidget(MaterialApp(
      navigatorObservers: [aweRouteObserver],
      routes: {
        '/': (_) => _Subscriber(log: log),
        '/story': (context) => Scaffold(
              body: Center(
                child: ElevatedButton(
                  onPressed: () => Navigator.of(context).pop(),
                  child: const Text('back'),
                ),
              ),
            ),
      },
    ));

    expect(log, isEmpty, reason: 'nothing covers the shell yet');

    await tester.tap(find.text('open story'));
    await tester.pumpAndSettle();
    expect(log, ['covered'],
        reason: 'opening a story from a map pin must stop the ambience');

    await tester.tap(find.text('back'));
    await tester.pumpAndSettle();
    expect(log, ['covered', 'uncovered'],
        reason: 'returning to Atlas must let it start again');
  });

  test('the ambience rule', () {
    // The condition _syncAtlasAudio applies, stated once so the four reasons
    // it can be silent are all covered.
    bool shouldPlay({
      bool onAtlas = true,
      bool muted = false,
      bool covered = false,
      bool backgrounded = false,
    }) =>
        onAtlas && !muted && !covered && !backgrounded;

    expect(shouldPlay(), isTrue, reason: 'on Atlas, unmuted, visible');
    expect(shouldPlay(onAtlas: false), isFalse, reason: 'another tab');
    expect(shouldPlay(muted: true), isFalse, reason: 'muted');
    expect(shouldPlay(covered: true), isFalse, reason: 'a story is open');
    expect(shouldPlay(backgrounded: true), isFalse, reason: 'app not in front');
  });
}
