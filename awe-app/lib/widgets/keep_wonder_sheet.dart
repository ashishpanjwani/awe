import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:awe/theme.dart';

// Same contrast fix as wonder_action_row.dart — AweColors.textSecondary
// measures 3.26:1 on AweColors.background, below the 4.5:1 floor, for text
// this small. Scoped locally rather than changed globally in theme.dart.
const _mutedLabel = Color(0xFF77694F);
const _chipBorder = Color(0xFFE2D8C6);

/// Opens "Keep this one" — a feeling + note capture shown after a wonder is
/// kept (or reopened to revise an existing keep).
///
/// [isEditing] must reflect the actual kept state (not just whether
/// [initialFeeling]/[initialNote] are non-null — a wonder can be kept with
/// neither set, since both are optional), since it's what decides whether
/// the "Remove from Kept" link appears.
///
/// [onSave] and [onRemove] are supplied by the caller rather than this
/// widget touching WonderUserService/WonderCubit directly, so the same sheet
/// works whether the screen is Bloc-driven or holds its own local state.
/// Resolves `true` once saved or removed, `false` if dismissed untouched.
///
/// [blockColor] is the story colour of the screen the sheet was opened from,
/// so its button matches the Keep button the reader just tapped. Passed in
/// rather than read from a global for the reader's sake: an older story's
/// sheet must wear that story's colour, not today's.
Future<bool> showKeepWonderSheet(
  BuildContext context, {
  required bool isEditing,
  String? initialFeeling,
  String? initialNote,
  required Future<void> Function(String? feeling, String? note) onSave,
  Future<void> Function()? onRemove,
  Color? blockColor,
}) async {
  final result = await showModalBottomSheet<bool>(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    backgroundColor: AweColors.background,
    shape: const RoundedRectangleBorder(
      borderRadius: BorderRadius.vertical(top: Radius.circular(22)),
    ),
    builder: (_) => _KeepWonderSheet(
      isEditing: isEditing,
      initialFeeling: initialFeeling,
      initialNote: initialNote,
      onSave: onSave,
      onRemove: onRemove,
      block: blockColor ?? AweColors.accentSlate,
    ),
  );
  return result ?? false;
}

const _feelings = ['Small', 'Curious', 'Unsettled', 'Homesick', 'Delighted'];

class _KeepWonderSheet extends StatefulWidget {
  const _KeepWonderSheet({
    required this.isEditing,
    required this.initialFeeling,
    required this.initialNote,
    required this.onSave,
    required this.onRemove,
    required this.block,
  });

  final bool isEditing;
  final String? initialFeeling;
  final String? initialNote;
  final Future<void> Function(String? feeling, String? note) onSave;
  final Future<void> Function()? onRemove;

  /// This story's block colour, already resolved against the 4.5:1 floor by
  /// StoryColors, so white sits legibly on it.
  final Color block;

  @override
  State<_KeepWonderSheet> createState() => _KeepWonderSheetState();
}

class _KeepWonderSheetState extends State<_KeepWonderSheet> {
  // Nothing pre-selected: feeling is optional, and defaulting one in for the
  // user would misrepresent how they feel before they've said anything.
  late String? _feeling = widget.initialFeeling;
  late final _noteController =
      TextEditingController(text: widget.initialNote ?? '');
  bool _saving = false;
  String? _error;

  @override
  void dispose() {
    _noteController.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    setState(() {
      _saving = true;
      _error = null;
    });
    final note = _noteController.text.trim();
    try {
      await widget.onSave(_feeling, note.isEmpty ? null : note);
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _saving = false;
        _error = "Couldn't save. Try again.";
      });
      return;
    }
    if (!mounted) return;
    Navigator.of(context).pop(true);
  }

  Future<void> _remove() async {
    final onRemove = widget.onRemove;
    if (onRemove == null) return;
    setState(() {
      _saving = true;
      _error = null;
    });
    try {
      await onRemove();
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _saving = false;
        _error = "Couldn't remove. Try again.";
      });
      return;
    }
    if (!mounted) return;
    Navigator.of(context).pop(true);
  }

  @override
  Widget build(BuildContext context) {
    // Lift the sheet by the keyboard's height so the note field stays in view
    // while typing, and let it scroll on short screens where the lifted sheet
    // would otherwise overflow.
    return Padding(
      padding: EdgeInsets.only(bottom: MediaQuery.viewInsetsOf(context).bottom),
      child: SingleChildScrollView(
        padding: EdgeInsets.fromLTRB(
            24, 26, 24, 38 + MediaQuery.of(context).padding.bottom),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Center(
              child: Container(
                width: 40,
                height: 4,
                decoration: BoxDecoration(
                  color: const Color(0xFFDED3C0),
                  borderRadius: BorderRadius.circular(9),
                ),
              ),
            ),
            const SizedBox(height: 22),
            Text(
              (widget.isEditing ? 'Your note' : 'Keep this one').toUpperCase(),
              style: GoogleFonts.bigShoulders(
                fontSize: 38,
                fontWeight: FontWeight.w900,
                height: 0.9,
                color: AweColors.textPrimary,
              ),
            ),
            const SizedBox(height: 22),
            Text(
              'HOW DO YOU FEEL?',
              style: GoogleFonts.ibmPlexMono(
                fontSize: 10.5,
                letterSpacing: 2.1,
                color: _mutedLabel,
              ),
            ),
            const SizedBox(height: 12),
            Wrap(
              spacing: 9,
              runSpacing: 9,
              children: _feelings.map((f) {
                final isSelected = _feeling == f;
                return _FeelingChip(
                  label: f,
                  isSelected: isSelected,
                  block: widget.block,
                  // Tap-to-deselect: feeling is optional, so picking the same
                  // chip again clears it rather than being stuck selected.
                  onTap: () => setState(() => _feeling = isSelected ? null : f),
                );
              }).toList(),
            ),
            const SizedBox(height: 22),
            Text(
              'ANYTHING YOU WANT TO REMEMBER?',
              style: GoogleFonts.ibmPlexMono(
                fontSize: 10.5,
                letterSpacing: 2.1,
                color: _mutedLabel,
              ),
            ),
            const SizedBox(height: 12),
            ConstrainedBox(
              constraints: const BoxConstraints(minHeight: 84),
              child: TextField(
                controller: _noteController,
                minLines: 3,
                maxLines: 6,
                style: GoogleFonts.sourceSans3(
                  fontSize: 17,
                  height: 1.6,
                  color: AweColors.textPrimary,
                ),
                decoration: InputDecoration(
                  filled: true,
                  fillColor: Colors.white,
                  hintText: 'I had no idea a place like this existed…',
                  hintStyle: GoogleFonts.sourceSans3(
                    fontSize: 17,
                    height: 1.6,
                    fontStyle: FontStyle.italic,
                    color: _mutedLabel,
                  ),
                  contentPadding: const EdgeInsets.all(16),
                  border: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(12),
                    borderSide: const BorderSide(color: _chipBorder),
                  ),
                  enabledBorder: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(12),
                    borderSide: const BorderSide(color: _chipBorder),
                  ),
                  focusedBorder: OutlineInputBorder(
                    borderRadius: BorderRadius.circular(12),
                    borderSide: BorderSide(color: widget.block, width: 1.5),
                  ),
                ),
              ),
            ),
            const SizedBox(height: 22),
            GestureDetector(
              onTap: _saving ? null : _submit,
              child: Container(
                height: 54,
                decoration: BoxDecoration(
                  color: widget.block,
                  borderRadius: BorderRadius.circular(27),
                ),
                child: Center(
                  child: _saving
                      ? const SizedBox(
                          width: 20,
                          height: 20,
                          child: CircularProgressIndicator(
                            strokeWidth: 2,
                            valueColor:
                                AlwaysStoppedAnimation<Color>(Colors.white),
                          ),
                        )
                      : Text(
                          widget.isEditing ? 'Save' : 'Keep it',
                          style: GoogleFonts.sourceSans3(
                            fontSize: 16,
                            fontWeight: FontWeight.w600,
                            color: Colors.white,
                          ),
                        ),
                ),
              ),
            ),
            if (widget.isEditing && widget.onRemove != null) ...[
              const SizedBox(height: 16),
              Center(
                child: GestureDetector(
                  onTap: _saving ? null : _remove,
                  child: Text(
                    'REMOVE FROM KEPT',
                    style: GoogleFonts.ibmPlexMono(
                      fontSize: 10,
                      letterSpacing: 1.6,
                      color: _mutedLabel,
                    ),
                  ),
                ),
              ),
            ],
            if (_error != null) ...[
              const SizedBox(height: 10),
              Text(
                _error!,
                textAlign: TextAlign.center,
                style: GoogleFonts.sourceSans3(
                  fontSize: 13,
                  color: AweColors.error,
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }
}

class _FeelingChip extends StatelessWidget {
  const _FeelingChip({
    required this.label,
    required this.isSelected,
    required this.onTap,
    required this.block,
  });

  final String label;
  final bool isSelected;
  final VoidCallback onTap;
  final Color block;

  static const _fade = Duration(milliseconds: 180);

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: onTap,
      child: AnimatedContainer(
        duration: _fade,
        curve: Curves.easeOut,
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
        decoration: BoxDecoration(
          color: isSelected ? block : Colors.transparent,
          borderRadius: BorderRadius.circular(30),
          border: Border.all(color: isSelected ? block : _chipBorder),
        ),
        // The label's colour is animated too, so it doesn't snap to white a
        // beat before the fill has arrived under it.
        child: AnimatedDefaultTextStyle(
          duration: _fade,
          curve: Curves.easeOut,
          style: GoogleFonts.sourceSans3(
            fontSize: 15,
            color: isSelected ? Colors.white : AweColors.textBody,
          ),
          child: Text(label),
        ),
      ),
    );
  }
}
