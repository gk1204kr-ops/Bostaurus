import 'package:flutter/material.dart';

abstract final class BostaurusTheme {
  static const navy = Color(0xFF123B75);
  static const blue = Color(0xFF1565C0);
  static const accent = Color(0xFF007DAA);
  static const cyan = Color(0xFF16A0D8);
  static const emerald = Color(0xFF1D8A56);
  static const canvas = Color(0xFFF3F6FB);
  static const pale = Color(0xFFE6F2FF);
  static const soft = Color(0xFFF4F8FD);
  static const ink = Color(0xFF15223E);
  static const muted = Color(0xFF607089);
  static const border = Color(0xFFDCE6F2);
  static const success = Color(0xFF1E824C);
  static const warning = Color(0xFFB36B00);
  static const danger = Color(0xFFC23947);
  static const review = Color(0xFF6B4EC2);
  static const forest = blue;
  static const mint = pale;
  static const cream = Colors.white;
  static const space = 16.0;
  static const radius = 18.0;
  static const sectionGap = 22.0;
  static const gap = 12.0;
  static const pageWidth = 760.0;

  static const shadow = BoxShadow(
    color: Color(0x14123B75),
    blurRadius: 18,
    offset: Offset(0, 6),
  );

  static const floatingShadow = BoxShadow(
    color: Color(0x28123B75),
    blurRadius: 24,
    offset: Offset(0, 10),
  );

  static ThemeData get light {
    final colors = ColorScheme.fromSeed(
      seedColor: blue,
      primary: navy,
      secondary: accent,
      surface: Colors.white,
      onSurface: ink,
      error: danger,
      surfaceContainerHighest: pale,
    );
    final base = ThemeData(
      useMaterial3: true,
      colorScheme: colors,
      fontFamily: 'Roboto',
    );
    final shape = RoundedRectangleBorder(
      borderRadius: BorderRadius.circular(radius),
    );
    final inputBorder = OutlineInputBorder(
      borderRadius: BorderRadius.circular(14),
      borderSide: const BorderSide(color: border),
    );
    return base.copyWith(
      scaffoldBackgroundColor: canvas,
      textTheme: base.textTheme
          .apply(bodyColor: ink, displayColor: ink)
          .copyWith(
            headlineMedium: const TextStyle(
              fontSize: 25,
              fontWeight: FontWeight.w800,
              color: ink,
              letterSpacing: -0.4,
              height: 1.2,
            ),
            headlineSmall: const TextStyle(
              fontSize: 21,
              fontWeight: FontWeight.w800,
              color: ink,
              letterSpacing: -0.3,
              height: 1.25,
            ),
            titleLarge: const TextStyle(
              fontSize: 19,
              fontWeight: FontWeight.w800,
              letterSpacing: -0.2,
              color: ink,
            ),
            titleMedium: const TextStyle(
              fontSize: 15.5,
              fontWeight: FontWeight.w700,
              color: ink,
            ),
            bodyMedium: const TextStyle(fontSize: 14, height: 1.45, color: ink),
            bodySmall: const TextStyle(fontSize: 12, height: 1.4, color: muted),
          )
          .apply(fontFamily: 'Roboto'),
      appBarTheme: const AppBarTheme(
        backgroundColor: Colors.white,
        foregroundColor: navy,
        surfaceTintColor: Colors.transparent,
        centerTitle: false,
        elevation: 0,
        scrolledUnderElevation: 1,
        titleTextStyle: TextStyle(
          fontFamily: 'Roboto',
          fontSize: 19,
          fontWeight: FontWeight.w800,
          color: navy,
          letterSpacing: -0.2,
        ),
      ),
      cardTheme: CardThemeData(
        color: Colors.white,
        surfaceTintColor: Colors.transparent,
        elevation: 3,
        shadowColor: const Color(0x14123B75),
        margin: const EdgeInsets.only(bottom: 12),
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(radius),
          side: const BorderSide(color: border, width: 0.9),
        ),
      ),
      listTileTheme: const ListTileThemeData(
        contentPadding: EdgeInsets.symmetric(horizontal: 16, vertical: 6),
        iconColor: blue,
        minVerticalPadding: 12,
      ),
      dividerTheme: const DividerThemeData(color: border, space: 24),
      inputDecorationTheme: InputDecorationTheme(
        filled: true,
        fillColor: Colors.white,
        border: inputBorder,
        enabledBorder: inputBorder,
        focusedBorder: inputBorder.copyWith(
          borderSide: const BorderSide(color: accent, width: 2),
        ),
        contentPadding: const EdgeInsets.symmetric(
          horizontal: 16,
          vertical: 15,
        ),
      ),
      filledButtonTheme: FilledButtonThemeData(
        style: FilledButton.styleFrom(
          backgroundColor: navy,
          foregroundColor: Colors.white,
          minimumSize: const Size(48, 50),
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
          padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 14),
          textStyle: const TextStyle(fontWeight: FontWeight.w700, fontSize: 14.5),
        ),
      ),
      outlinedButtonTheme: OutlinedButtonThemeData(
        style: OutlinedButton.styleFrom(
          foregroundColor: navy,
          backgroundColor: Colors.white,
          minimumSize: const Size(48, 48),
          shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
          side: const BorderSide(color: border, width: 1.2),
          textStyle: const TextStyle(fontWeight: FontWeight.w700, fontSize: 14),
        ),
      ),
      textButtonTheme: TextButtonThemeData(
        style: TextButton.styleFrom(
          foregroundColor: accent,
          minimumSize: const Size(44, 44),
          textStyle: const TextStyle(fontWeight: FontWeight.w700),
        ),
      ),
      iconButtonTheme: IconButtonThemeData(
        style: IconButton.styleFrom(
          minimumSize: const Size(44, 44),
          foregroundColor: navy,
        ),
      ),
      chipTheme: ChipThemeData(
        backgroundColor: Colors.white,
        selectedColor: navy,
        labelStyle: const TextStyle(fontWeight: FontWeight.w600, fontSize: 13),
        side: const BorderSide(color: border),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
      ),
      snackBarTheme: SnackBarThemeData(
        backgroundColor: navy,
        behavior: SnackBarBehavior.floating,
        shape: shape,
      ),
      dialogTheme: DialogThemeData(backgroundColor: Colors.white, shape: shape),
      bottomSheetTheme: const BottomSheetThemeData(
        backgroundColor: Colors.white,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
        ),
      ),
    );
  }
}

class BostaurusLogo extends StatelessWidget {
  const BostaurusLogo({this.size = 110, super.key});
  final double size;
  @override
  Widget build(BuildContext context) => Image.asset(
    'assets/branding/bostaurus_logo_full_transparent.png',
    width: size,
    height: size,
    fit: BoxFit.contain,
    cacheWidth: (size * 3).round(),
    semanticLabel: 'Bostaurus Lab. BosTaurus Life Science Private Limited.',
  );
}

IconData categoryIcon(String? name) {
  final text = (name ?? '').toLowerCase();
  if (text.contains('water')) return Icons.water_drop_rounded;
  if (text.contains('grain') || text.contains('wheat') || text.contains('plant')) {
    return Icons.grass_rounded;
  }
  if (text.contains('feed')) return Icons.grain_rounded;
  if (text.contains('soil') || text.contains('crop')) return Icons.eco_rounded;
  if (text.contains('milk') || text.contains('dairy')) {
    return Icons.local_drink_rounded;
  }
  if (text.contains('molass')) return Icons.science_rounded;
  if (text.contains('mycotox') || text.contains('toxin')) return Icons.biotech_rounded;
  if (text.contains('oil') || text.contains('fat')) return Icons.opacity_rounded;
  return Icons.biotech_rounded;
}

String? categoryAssetFor(String? name) {
  final text = (name ?? '').toLowerCase();
  if (text.contains('soil') || text.contains('plant') || text.contains('crop')) {
    return 'assets/images/cat_soil.jpg';
  }
  if (text.contains('water') || text.contains('dairy') || text.contains('milk')) {
    return 'assets/images/cat_water.jpg';
  }
  if (text.contains('feed') || text.contains('nutri') || text.contains('molass') || text.contains('oil')) {
    return 'assets/images/cat_feed.jpg';
  }
  return null;
}

Color categoryTint(String? name) {
  final text = (name ?? '').toLowerCase();
  if (text.contains('soil') || text.contains('plant')) return BostaurusTheme.emerald;
  if (text.contains('water')) return BostaurusTheme.accent;
  if (text.contains('feed') || text.contains('nutri')) return const Color(0xFF2855A3);
  if (text.contains('molass') || text.contains('sugar')) return const Color(0xFF0284C7);
  if (text.contains('mycotox')) return BostaurusTheme.review;
  return BostaurusTheme.blue;
}

class LivelyIconBadge extends StatelessWidget {
  const LivelyIconBadge({
    required this.icon,
    this.color = BostaurusTheme.blue,
    this.size = 44,
    this.iconSize = 22,
    this.radius = 13,
    super.key,
  });

  final IconData icon;
  final Color color;
  final double size;
  final double iconSize;
  final double radius;

  @override
  Widget build(BuildContext context) => Container(
    width: size,
    height: size,
    decoration: BoxDecoration(
      gradient: LinearGradient(
        colors: [color.withValues(alpha: 0.18), color.withValues(alpha: 0.06)],
        begin: Alignment.topLeft,
        end: Alignment.bottomRight,
      ),
      borderRadius: BorderRadius.circular(radius),
      border: Border.all(color: color.withValues(alpha: 0.16)),
    ),
    child: Icon(icon, color: color, size: iconSize),
  );
}

class CategoryTileBadge extends StatelessWidget {
  const CategoryTileBadge({required this.name, this.size = 46, super.key});
  final String name;
  final double size;

  @override
  Widget build(BuildContext context) {
    final s = name.toLowerCase();
    if (s.contains('wheat') || s.contains('grain') || s.contains('seed') || s.contains('cereal')) {
      return Image.asset(
        'assets/images/icon_wheat.jpg',
        width: size,
        height: size,
        fit: BoxFit.contain,
      );
    }
    if (s.contains('feed') || s.contains('ration') || s.contains('fodder')) {
      return Image.asset(
        'assets/images/icon_feed.jpg',
        width: size,
        height: size,
        fit: BoxFit.contain,
      );
    }
    if (s.contains('water') || s.contains('dairy') || s.contains('milk') || s.contains('liquid')) {
      return CustomPaint(
        size: Size.square(size * 0.84),
        painter: _GlossyWaterDropPainter(),
      );
    }
    if (s.contains('molass') || s.contains('sugar') || s.contains('chem')) {
      return CustomPaint(
        size: Size.square(size * 0.86),
        painter: _LabTubeDropPainter(),
      );
    }
    final tint = categoryTint(name);
    return LivelyIconBadge(
      icon: categoryIcon(name),
      color: tint,
      size: size,
      iconSize: size * 0.56,
      radius: 14,
    );
  }
}

class _GlossyWaterDropPainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final w = size.width;
    final h = size.height;
    final path = Path()
      ..moveTo(w * 0.5, h * 0.04)
      ..cubicTo(w * 0.22, h * 0.42, w * 0.14, h * 0.62, w * 0.14, h * 0.72)
      ..arcToPoint(
        Offset(w * 0.86, h * 0.72),
        radius: Radius.circular(w * 0.36),
        clockwise: false,
      )
      ..cubicTo(w * 0.86, h * 0.62, w * 0.78, h * 0.42, w * 0.5, h * 0.04)
      ..close();

    final rect = Offset.zero & size;
    final fill = Paint()
      ..shader = const LinearGradient(
        begin: Alignment.topLeft,
        end: Alignment.bottomRight,
        colors: [Color(0xFF4FD1FF), Color(0xFF0A7AFF), Color(0xFF054B9C)],
      ).createShader(rect);
    canvas.drawShadow(path, const Color(0x400A7AFF), 4, true);
    canvas.drawPath(path, fill);

    final highlight = Paint()
      ..color = Colors.white.withValues(alpha: 0.68)
      ..style = PaintingStyle.fill;
    canvas.drawOval(
      Rect.fromCenter(center: Offset(w * 0.37, h * 0.61), width: w * 0.11, height: h * 0.19),
      highlight,
    );
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}

class _LabTubeDropPainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final w = size.width;
    final h = size.height;
    final stroke = Paint()
      ..color = BostaurusTheme.navy
      ..style = PaintingStyle.stroke
      ..strokeWidth = 2.1
      ..strokeCap = StrokeCap.round
      ..strokeJoin = StrokeJoin.round;

    final fillTube = Paint()..color = const Color(0xFFBAE6FD);
    final tubeRect = RRect.fromRectAndCorners(
      Rect.fromLTWH(w * 0.22, h * 0.16, w * 0.24, h * 0.72),
      bottomLeft: const Radius.circular(10),
      bottomRight: const Radius.circular(10),
    );
    canvas.drawRRect(
      RRect.fromRectAndCorners(
        Rect.fromLTWH(w * 0.24, h * 0.45, w * 0.20, h * 0.41),
        bottomLeft: const Radius.circular(8),
        bottomRight: const Radius.circular(8),
      ),
      fillTube,
    );
    canvas.drawRRect(tubeRect, stroke);
    canvas.drawLine(Offset(w * 0.17, h * 0.16), Offset(w * 0.51, h * 0.16), stroke);

    final glassCenter = Offset(w * 0.63, h * 0.48);
    final glassFill = Paint()..color = const Color(0xFFE0F2FE);
    canvas.drawCircle(glassCenter, w * 0.20, glassFill);
    canvas.drawCircle(glassCenter, w * 0.20, stroke);
    canvas.drawLine(
      Offset(w * 0.76, h * 0.62),
      Offset(w * 0.92, h * 0.80),
      stroke..strokeWidth = 2.8,
    );
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}

class CategoryVisual extends StatelessWidget {
  const CategoryVisual({this.name, this.imageUrl, this.height = 110, super.key});
  final String? name;
  final String? imageUrl;
  final double height;

  @override
  Widget build(BuildContext context) {
    final asset = categoryAssetFor(name);
    final tint = categoryTint(name);
    if (imageUrl != null && imageUrl!.isNotEmpty) {
      return SizedBox(
        height: height,
        width: double.infinity,
        child: Stack(
          fit: StackFit.expand,
          children: [
            Image.network(
              imageUrl!,
              fit: BoxFit.cover,
              errorBuilder: (_, _, _) => _fallback(asset, tint),
            ),
            Positioned.fill(
              child: DecoratedBox(
                decoration: BoxDecoration(
                  gradient: LinearGradient(
                    begin: Alignment.topCenter,
                    end: Alignment.bottomCenter,
                    colors: [
                      Colors.transparent,
                      BostaurusTheme.navy.withValues(alpha: 0.35),
                    ],
                  ),
                ),
              ),
            ),
          ],
        ),
      );
    }
    return _fallback(asset, tint);
  }

  Widget _fallback(String? asset, Color tint) => Container(
    height: height,
    width: double.infinity,
    decoration: BoxDecoration(
      gradient: LinearGradient(
        colors: [tint.withValues(alpha: 0.14), BostaurusTheme.pale],
        begin: Alignment.topLeft,
        end: Alignment.bottomRight,
      ),
    ),
    child: Stack(
      fit: StackFit.expand,
      children: [
        if (asset != null)
          Image.asset(asset, fit: BoxFit.cover)
        else ...[
          Positioned(
            right: -12,
            bottom: -18,
            child: Icon(
              Icons.eco_rounded,
              size: height * 0.95,
              color: tint.withValues(alpha: 0.12),
            ),
          ),
          Center(
            child: Container(
              padding: const EdgeInsets.all(14),
              decoration: BoxDecoration(
                color: Colors.white.withValues(alpha: 0.9),
                shape: BoxShape.circle,
                boxShadow: const [BostaurusTheme.shadow],
              ),
              child: Icon(categoryIcon(name), size: height * 0.36, color: tint),
            ),
          ),
        ],
      ],
    ),
  );
}

class InteractiveScaleCard extends StatefulWidget {
  const InteractiveScaleCard({
    required this.child,
    this.onTap,
    this.borderRadius = 18,
    this.color = Colors.white,
    this.padding,
    this.borderColor,
    super.key,
  });

  final Widget child;
  final VoidCallback? onTap;
  final double borderRadius;
  final Color color;
  final EdgeInsetsGeometry? padding;
  final Color? borderColor;

  @override
  State<InteractiveScaleCard> createState() => _InteractiveScaleCardState();
}

class _InteractiveScaleCardState extends State<InteractiveScaleCard> {
  bool _pressed = false;

  @override
  Widget build(BuildContext context) => AnimatedScale(
    scale: _pressed ? 0.98 : 1.0,
    duration: const Duration(milliseconds: 110),
    curve: Curves.easeOutCubic,
    child: Container(
      decoration: BoxDecoration(
        color: widget.color,
        borderRadius: BorderRadius.circular(widget.borderRadius),
        border: Border.all(color: widget.borderColor ?? BostaurusTheme.border),
        boxShadow: const [BostaurusTheme.shadow],
      ),
      child: Material(
        color: Colors.transparent,
        borderRadius: BorderRadius.circular(widget.borderRadius),
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: widget.onTap,
          onHighlightChanged: (v) {
            if (widget.onTap != null && mounted) setState(() => _pressed = v);
          },
          child: widget.padding != null
              ? Padding(padding: widget.padding!, child: widget.child)
              : widget.child,
        ),
      ),
    ),
  );
}

class BostaurusStatusBadge extends StatelessWidget {
  const BostaurusStatusBadge(this.status, {this.label, super.key});
  final String status;
  final String? label;

  static Color colorFor(String value) {
    final s = value.toUpperCase().replaceAll(' ', '_');
    if (['FAILED', 'REJECTED', 'EXCEPTION', 'PAYMENT_EXCEPTION'].contains(s)) {
      return BostaurusTheme.danger;
    }
    if (['CANCELLED', 'CANCELED'].contains(s)) return BostaurusTheme.muted;
    if ([
      'CONFIRMED',
      'SUCCESS',
      'ACCEPTED',
      'PUBLISHED',
      'PAID',
      'COMPLETED',
      'DELIVERED',
      'RECEIVED',
      'DEFAULT',
    ].contains(s)) {
      return BostaurusTheme.success;
    }
    if (s.contains('REVIEW') || s.contains('TESTING')) {
      return BostaurusTheme.review;
    }
    if (s.contains('PROGRESS') ||
        s.contains('TRANSIT') ||
        s == 'DISPATCHED' ||
        s == 'COLLECTED') {
      return BostaurusTheme.accent;
    }
    if (s.contains('PENDING') ||
        s.contains('AWAITING') ||
        s == 'CREATED' ||
        s == 'REQUESTED') {
      return BostaurusTheme.warning;
    }
    return BostaurusTheme.muted;
  }

  @override
  Widget build(BuildContext context) {
    final color = colorFor(status);
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
      decoration: BoxDecoration(
        color: color.withValues(alpha: .11),
        borderRadius: BorderRadius.circular(999),
        border: Border.all(color: color.withValues(alpha: .28)),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Container(
            width: 6,
            height: 6,
            decoration: BoxDecoration(color: color, shape: BoxShape.circle),
          ),
          const SizedBox(width: 6),
          Text(
            label ?? status.replaceAll('_', ' '),
            style: TextStyle(
              color: color,
              fontSize: 11.5,
              fontWeight: FontWeight.w700,
            ),
          ),
        ],
      ),
    );
  }
}

class LiveBookingStepper extends StatelessWidget {
  const LiveBookingStepper({required this.status, this.reportAvailable = false, super.key});
  final String status;
  final bool reportAvailable;

  int get _activeStep {
    if (reportAvailable || status == 'COMPLETED') return 4;
    if (status == 'IN_PROGRESS') return 2;
    if (status == 'CONFIRMED') return 1;
    return 0;
  }

  @override
  Widget build(BuildContext context) {
    const steps = [
      ('Booked', Icons.receipt_long_rounded),
      ('Pickup', Icons.local_shipping_rounded),
      ('At Lab', Icons.inventory_rounded),
      ('Testing', Icons.science_rounded),
      ('Report', Icons.verified_rounded),
    ];
    final current = _activeStep;
    return Row(
      children: List.generate(steps.length * 2 - 1, (i) {
        if (i.isOdd) {
          final stepIdx = i ~/ 2;
          final filled = stepIdx < current;
          return Expanded(
            child: Container(
              height: 3,
              margin: const EdgeInsets.only(bottom: 18),
              decoration: BoxDecoration(
                color: filled ? BostaurusTheme.emerald : BostaurusTheme.border,
                borderRadius: BorderRadius.circular(2),
              ),
            ),
          );
        }
        final stepIdx = i ~/ 2;
        final done = stepIdx < current;
        final active = stepIdx == current;
        final color = done
            ? BostaurusTheme.emerald
            : active
            ? BostaurusTheme.accent
            : BostaurusTheme.muted;
        return Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Container(
              width: 30,
              height: 30,
              decoration: BoxDecoration(
                color: done || active ? color : Colors.white,
                shape: BoxShape.circle,
                border: Border.all(color: color, width: 1.5),
              ),
              child: Icon(
                done ? Icons.check_rounded : steps[stepIdx].$2,
                size: 16,
                color: done || active ? Colors.white : color,
              ),
            ),
            const SizedBox(height: 4),
            Text(
              steps[stepIdx].$1,
              style: TextStyle(
                fontSize: 10,
                fontWeight: done || active ? FontWeight.w700 : FontWeight.w500,
                color: done || active ? BostaurusTheme.ink : BostaurusTheme.muted,
              ),
            ),
          ],
        );
      }),
    );
  }
}

class IdentityCard extends StatelessWidget {
  const IdentityCard({required this.name, required this.subtitle, super.key});
  final String name;
  final String subtitle;
  @override
  Widget build(BuildContext context) => Container(
    padding: const EdgeInsets.all(20),
    decoration: BoxDecoration(
      color: BostaurusTheme.pale,
      borderRadius: BorderRadius.circular(BostaurusTheme.radius),
    ),
    child: Row(
      children: [
        CircleAvatar(
          radius: 27,
          backgroundColor: BostaurusTheme.navy,
          child: Text(
            name.trim().isEmpty
                ? 'B'
                : name.trim().substring(0, 1).toUpperCase(),
            style: const TextStyle(color: Colors.white, fontSize: 22),
          ),
        ),
        const SizedBox(width: 14),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(name, style: Theme.of(context).textTheme.titleLarge),
              const SizedBox(height: 4),
              Text(subtitle, style: Theme.of(context).textTheme.bodySmall),
            ],
          ),
        ),
      ],
    ),
  );
}
