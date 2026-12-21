import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';

/// The photograph's credit, as stored on the story ("Photo by … on
/// Unsplash", a Wikimedia licence line, a news outlet), set the way a
/// magazine credits a photo: small, running up the photo's right edge.
/// Place it in the hero's Stack. Shows nothing when a story has no credit.
class PhotoCredit extends StatelessWidget {
  final String attribution;
  const PhotoCredit({super.key, required this.attribution});

  @override
  Widget build(BuildContext context) {
    final credit = attribution.trim();
    if (credit.isEmpty) return const SizedBox.shrink();
    return Positioned(
      right: 6,
      top: MediaQuery.paddingOf(context).top + 16,
      bottom: 16,
      child: RotatedBox(
        quarterTurns: 3,
        child: Align(
          alignment: Alignment.centerLeft,
          child: Text(
            credit,
            maxLines: 2,
            overflow: TextOverflow.ellipsis,
            style: GoogleFonts.ibmPlexMono(
              fontSize: 8.5,
              height: 1.3,
              letterSpacing: 0.3,
              color: Colors.white.withValues(alpha: 0.75),
              shadows: const [Shadow(color: Color(0x99000000), blurRadius: 4)],
            ),
          ),
        ),
      ),
    );
  }
}
