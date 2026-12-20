import 'dart:async';
import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:in_app_purchase/in_app_purchase.dart';
import 'package:in_app_purchase_android/in_app_purchase_android.dart';
import 'package:awe/services/analytics_service.dart';
import 'package:awe/services/premium_service.dart';
import 'package:awe/theme.dart';

class PaywallScreen extends StatefulWidget {
  const PaywallScreen({super.key, this.from = 'unknown'});

  /// Which screen sent the reader here, for the `paywall_viewed` event.
  final String from;

  @override
  State<PaywallScreen> createState() => _PaywallScreenState();
}

class _PaywallScreenState extends State<PaywallScreen> {
  bool _loading = false;
  bool _processing = false;
  int _selectedPlan = 1; // 0 = monthly, 1 = annual
  StreamSubscription<bool>? _premiumSub;
  StreamSubscription<List<PurchaseDetails>>? _purchaseWatchSub;

  @override
  void initState() {
    super.initState();
    AnalyticsService().paywallViewed(widget.from);
    _premiumSub = PremiumService().onPremiumActivated.listen((_) {
      if (mounted) Navigator.of(context).pop();
    });
  }

  @override
  void dispose() {
    _premiumSub?.cancel();
    _purchaseWatchSub?.cancel();
    super.dispose();
  }

  void _watchPurchaseResult() {
    _purchaseWatchSub?.cancel();
    _purchaseWatchSub =
        InAppPurchase.instance.purchaseStream.listen((purchases) {
      for (final p in purchases) {
        if (p.status == PurchaseStatus.purchased ||
            p.status == PurchaseStatus.restored) {
          if (mounted) setState(() => _processing = true);
        } else if (p.status == PurchaseStatus.canceled ||
            p.status == PurchaseStatus.error) {
          if (mounted) setState(() => _processing = false);
          _purchaseWatchSub?.cancel();
        }
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    final premium = PremiumService();
    final monthly = premium.monthlyProduct;
    final annual = premium.annualProduct;

    return Scaffold(
      backgroundColor: AweColors.background,
      body: Stack(
        children: [
          SafeArea(
            child: Column(
              children: [
                // Close button
                Align(
                  alignment: Alignment.topRight,
                  child: Padding(
                    padding: const EdgeInsets.only(top: 4, right: 8),
                    child: IconButton(
                      icon: const Icon(Icons.close,
                          size: 24, color: AweColors.textPrimary),
                      onPressed: () => Navigator.of(context).pop(),
                    ),
                  ),
                ),

                Expanded(
                  child: SingleChildScrollView(
                    padding: const EdgeInsets.fromLTRB(24, 0, 24, 24),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        // Header — label + big title, as on every other screen
                        Text(
                          'AWE PREMIUM',
                          style: GoogleFonts.ibmPlexMono(
                            fontSize: 10.5,
                            letterSpacing: 1.8,
                            color: AweColors.deepCoral,
                          ),
                        ),
                        const SizedBox(height: 6),
                        Text(
                          'ONE A DAY\nNOT ENOUGH?',
                          style: GoogleFonts.bigShoulders(
                            fontSize: 46,
                            fontWeight: FontWeight.w900,
                            height: 0.88,
                            color: AweColors.textPrimary,
                          ),
                        ),
                        const SizedBox(height: 12),
                        Text(
                          'Read all of Awe, from the very first story.',
                          style: GoogleFonts.newsreader(
                            fontSize: 19,
                            fontStyle: FontStyle.italic,
                            color: AweColors.textPrimary,
                          ),
                        ),
                        const SizedBox(height: 24),

                        // Feature list — ruled rows
                        const Divider(height: 1, thickness: 1, color: _rule),
                        const _FeatureRow(
                            icon: Icons.history,
                            text: 'Every story ever told on Awe'),
                        const _FeatureRow(
                            icon: Icons.layers_outlined,
                            text: 'All the collections'),
                        const _FeatureRow(
                            icon: Icons.search,
                            text: 'Search and filter the whole archive'),
                        const SizedBox(height: 28),

                        // Plan cards
                        Text(
                          'CHOOSE A PLAN',
                          style: GoogleFonts.ibmPlexMono(
                            fontSize: 10,
                            letterSpacing: 1.8,
                            color: _muted,
                          ),
                        ),
                        const SizedBox(height: 12),
                        if (monthly != null)
                          _PlanCard(
                            title: 'Monthly',
                            price: _resolvePrice(monthly),
                            period: '/month',
                            badge:
                                _hasFreeTrial(monthly) ? '7 days free' : null,
                            isSelected: _selectedPlan == 0,
                            onTap: () => setState(() => _selectedPlan = 0),
                          ),
                        const SizedBox(height: 12),
                        if (annual != null)
                          _PlanCard(
                            title: 'Annual',
                            price: _resolvePrice(annual),
                            period: '/year',
                            badge: _hasFreeTrial(annual) ? '7 days free' : null,
                            isSelected: _selectedPlan == 1,
                            onTap: () => setState(() => _selectedPlan = 1),
                          ),

                        if (monthly == null && annual == null)
                          Padding(
                            padding: const EdgeInsets.symmetric(vertical: 20),
                            child: Text(
                              'Subscriptions are loading…',
                              textAlign: TextAlign.center,
                              style: GoogleFonts.sourceSans3(
                                  fontSize: 15, color: _muted),
                            ),
                          ),

                        const SizedBox(height: 28),

                        // Subscribe button — coral pill, ink label
                        GestureDetector(
                          onTap: _loading ? null : () => _onSubscribe(context),
                          child: Container(
                            height: 56,
                            decoration: BoxDecoration(
                              color: _loading
                                  ? AweColors.coral.withValues(alpha: 0.5)
                                  : AweColors.coral,
                              borderRadius: BorderRadius.circular(28),
                            ),
                            child: Center(
                              child: _loading
                                  ? const SizedBox(
                                      width: 24,
                                      height: 24,
                                      child: CircularProgressIndicator(
                                          strokeWidth: 2.5,
                                          color: AweColors.textPrimary),
                                    )
                                  : Text(
                                      _subscribeButtonLabel(
                                        _selectedPlan == 1 ? annual : monthly,
                                      ),
                                      style: GoogleFonts.sourceSans3(
                                        fontSize: 17,
                                        fontWeight: FontWeight.w600,
                                        color: AweColors.textPrimary,
                                      ),
                                    ),
                            ),
                          ),
                        ),
                        const SizedBox(height: 8),

                        // Restore
                        Center(
                          child: TextButton(
                            onPressed: () async {
                              if (!_paymentsOpen) {
                                ScaffoldMessenger.of(context).showSnackBar(
                                  const SnackBar(
                                      content: Text('Premium is coming soon.')),
                                );
                                return;
                              }
                              await PremiumService().restorePurchases();
                              if (!context.mounted) return;
                              ScaffoldMessenger.of(context).showSnackBar(
                                const SnackBar(
                                    content: Text(
                                        'Checking for previous purchases...')),
                              );
                            },
                            style: TextButton.styleFrom(
                                foregroundColor: AweColors.deepCoral),
                            child: Text(
                              'Restore purchases',
                              style: GoogleFonts.sourceSans3(
                                  fontSize: 15, fontWeight: FontWeight.w600),
                            ),
                          ),
                        ),
                        const SizedBox(height: 4),

                        // Legal links
                        Row(
                          mainAxisAlignment: MainAxisAlignment.center,
                          children: [
                            GestureDetector(
                              onTap: () =>
                                  Navigator.of(context).pushNamed('/terms'),
                              child: Text(
                                'Terms',
                                style: GoogleFonts.ibmPlexMono(
                                    fontSize: 11.5, color: _muted),
                              ),
                            ),
                            Text(' · ',
                                style: GoogleFonts.ibmPlexMono(
                                    fontSize: 11.5, color: _muted)),
                            GestureDetector(
                              onTap: () =>
                                  Navigator.of(context).pushNamed('/privacy'),
                              child: Text(
                                'Privacy',
                                style: GoogleFonts.ibmPlexMono(
                                    fontSize: 11.5, color: _muted),
                              ),
                            ),
                          ],
                        ),
                      ],
                    ),
                  ),
                ),
              ],
            ),
          ),

          // Processing overlay — shown while verifying purchase with Play API
          if (_processing)
            Container(
              color: AweColors.background.withValues(alpha: 0.92),
              child: Center(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    const CircularProgressIndicator(
                      strokeWidth: 2.5,
                      color: AweColors.textPrimary,
                    ),
                    const SizedBox(height: 20),
                    Text(
                      'ACTIVATING YOUR PLAN',
                      style: GoogleFonts.bigShoulders(
                        fontSize: 28,
                        fontWeight: FontWeight.w900,
                        color: AweColors.textPrimary,
                      ),
                    ),
                    const SizedBox(height: 6),
                    Text(
                      'Just a moment',
                      style: GoogleFonts.sourceSans3(
                        fontSize: 15,
                        color: _muted,
                      ),
                    ),
                  ],
                ),
              ),
            ),
        ],
      ),
    );
  }

  bool _hasFreeTrial(ProductDetails product) {
    if (product is GooglePlayProductDetails) {
      final offers = product.productDetails.subscriptionOfferDetails;
      if (offers != null) {
        for (final offer in offers) {
          for (final phase in offer.pricingPhases) {
            if (phase.priceAmountMicros == 0) return true;
          }
        }
      }
    }
    return false;
  }

  String _subscribeButtonLabel(ProductDetails? product) {
    if (product != null && _hasFreeTrial(product))
      return 'Start 7-Day Free Trial';
    return 'Subscribe Now';
  }

  String _resolvePrice(ProductDetails product) {
    if (product is GooglePlayProductDetails) {
      final offers = product.productDetails.subscriptionOfferDetails;
      if (offers != null) {
        for (final offer in offers) {
          final phases = offer.pricingPhases;
          // Last phase is always the recurring price after any trial
          for (final phase in phases.reversed) {
            if (phase.priceAmountMicros > 0) {
              return phase.formattedPrice;
            }
          }
        }
      }
    }
    return product.price;
  }

  Future<void> _onSubscribe(BuildContext context) async {
    AnalyticsService().checkoutStarted(_selectedPlan == 1 ? 'annual' : 'monthly');
    if (!_paymentsOpen) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Premium is coming soon.')),
      );
      return;
    }

    final premium = PremiumService();
    final product =
        _selectedPlan == 1 ? premium.annualProduct : premium.monthlyProduct;
    if (product == null) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
            content: Text('Subscription not available. Please try again.')),
      );
      return;
    }

    setState(() => _loading = true);
    _watchPurchaseResult();
    try {
      await premium.purchaseSubscription(product);
    } catch (e) {
      _purchaseWatchSub?.cancel();
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Purchase failed: $e')),
        );
      }
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }
}

// Off until the payment gateway is in: Subscribe and Restore purchases show
// "coming soon" instead of reaching Play. Set to true to sell through Play.
const _paymentsOpen = false;

// Muted text and hairlines on cream, shared with Settings and Profile.
const _muted = Color(0xFF6F6252);
const _rule = Color(0xFFE6DCCB);

class _FeatureRow extends StatelessWidget {
  final IconData icon;
  final String text;
  const _FeatureRow({required this.icon, required this.text});

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(vertical: 16),
      decoration: const BoxDecoration(
        border: Border(bottom: BorderSide(color: _rule)),
      ),
      child: Row(
        children: [
          Icon(icon, size: 22, color: AweColors.textPrimary),
          const SizedBox(width: 16),
          Expanded(
            child: Text(
              text,
              style: GoogleFonts.sourceSans3(
                fontSize: 16,
                fontWeight: FontWeight.w600,
                color: AweColors.textPrimary,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _PlanCard extends StatelessWidget {
  final String title;
  final String price;
  final String period;
  final String? badge;
  final bool isSelected;
  final VoidCallback onTap;

  const _PlanCard({
    required this.title,
    required this.price,
    required this.period,
    this.badge,
    required this.isSelected,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: onTap,
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 180),
        padding: const EdgeInsets.all(18),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(18),
          border: Border.all(
            color: isSelected ? AweColors.textPrimary : _rule,
            width: isSelected ? 2 : 1,
          ),
          boxShadow: [
            BoxShadow(
              color: const Color(0xFF3C2D14).withValues(alpha: 0.1),
              blurRadius: 20,
              offset: const Offset(0, 8),
              spreadRadius: -16,
            ),
          ],
        ),
        child: Row(
          children: [
            // Radio indicator
            Container(
              width: 22,
              height: 22,
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                border: Border.all(
                  color: isSelected ? AweColors.textPrimary : _muted,
                  width: isSelected ? 6 : 2,
                ),
              ),
            ),
            const SizedBox(width: 16),
            // Title + price
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    title.toUpperCase(),
                    style: GoogleFonts.bigShoulders(
                      fontSize: 24,
                      fontWeight: FontWeight.w900,
                      height: 1.0,
                      color: AweColors.textPrimary,
                    ),
                  ),
                  const SizedBox(height: 4),
                  Text.rich(
                    TextSpan(
                      children: [
                        TextSpan(
                          text: price,
                          style: GoogleFonts.newsreader(
                            fontSize: 17,
                            fontWeight: FontWeight.w600,
                            color: AweColors.textPrimary,
                          ),
                        ),
                        TextSpan(
                          text: ' $period',
                          style: GoogleFonts.sourceSans3(
                            fontSize: 14,
                            color: _muted,
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
            // Badge — deep coral text, outlined; coral never fills a badge
            if (badge != null)
              Container(
                padding:
                    const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                decoration: BoxDecoration(
                  border: Border.all(color: AweColors.deepCoral),
                  borderRadius: BorderRadius.circular(20),
                ),
                child: Text(
                  badge!.toUpperCase(),
                  style: GoogleFonts.ibmPlexMono(
                    fontSize: 10,
                    fontWeight: FontWeight.w600,
                    letterSpacing: 1.2,
                    color: AweColors.deepCoral,
                  ),
                ),
              ),
          ],
        ),
      ),
    );
  }
}
