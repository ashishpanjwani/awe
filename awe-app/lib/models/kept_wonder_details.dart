/// A visitor's own reaction to a wonder they've kept — how it made them
/// feel and anything they want to remember about it, captured in the
/// "Keep this one" sheet.
///
/// Unrelated to [Wonder.emotion]: that's an editorial mood tag (awe,
/// mystery, serenity...) set by whoever wrote the wonder, not the reader's
/// own feeling — hence "feeling" here rather than "emotion", to avoid
/// colliding with that existing, differently-scoped concept.
class KeptWonderDetails {
  final String? feeling;
  final String? note;
  final DateTime keptAt;

  const KeptWonderDetails({
    this.feeling,
    this.note,
    required this.keptAt,
  });

  factory KeptWonderDetails.fromJson(Map<String, dynamic> json) {
    return KeptWonderDetails(
      feeling: json['feeling'] as String?,
      note: json['note'] as String?,
      keptAt:
          DateTime.tryParse(json['keptAt'] as String? ?? '') ?? DateTime.now(),
    );
  }

  Map<String, dynamic> toJson() => {
        'feeling': feeling,
        'note': note,
        'keptAt': keptAt.toIso8601String(),
      };
}
