import 'package:flutter/material.dart';

import '../../core/design.dart';
import 'bookings.dart';

class BookingSummaryCard extends StatelessWidget {
  const BookingSummaryCard({required this.booking, super.key});
  final Booking booking;

  @override
  Widget build(BuildContext context) => Container(
    padding: const EdgeInsets.all(22),
    decoration: BoxDecoration(
      gradient: const LinearGradient(
        colors: [BostaurusTheme.navy, BostaurusTheme.blue],
      ),
      borderRadius: BorderRadius.circular(22),
    ),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        const Row(
          children: [
            Icon(Icons.assignment_outlined, color: Colors.white70),
            SizedBox(width: 10),
            Text(
              'YOUR BOOKING',
              style: TextStyle(
                color: Colors.white70,
                letterSpacing: 1.4,
                fontSize: 12,
              ),
            ),
          ],
        ),
        const SizedBox(height: 14),
        Text(
          booking.bookingNumber,
          style: const TextStyle(
            color: Colors.white,
            fontSize: 25,
            fontWeight: FontWeight.w700,
          ),
        ),
        const SizedBox(height: 12),
        BostaurusStatusBadge(booking.status, label: booking.statusLabel),
        const SizedBox(height: 16),
        Container(
          padding: const EdgeInsets.all(12),
          decoration: BoxDecoration(
            color: Colors.white,
            borderRadius: BorderRadius.circular(14),
          ),
          child: LiveBookingStepper(
            status: booking.status,
            reportAvailable: booking.reportStatus == 'REPORT_AVAILABLE',
          ),
        ),
        const SizedBox(height: 14),
        Text(
          'Created ${MaterialLocalizations.of(context).formatMediumDate(booking.createdAt.toLocal())}',
          style: const TextStyle(color: Colors.white70),
        ),
        const SizedBox(height: 6),
        Text(
          '${booking.items.length} ${booking.items.length == 1 ? 'test' : 'tests'} • ${booking.zoneName}',
          style: const TextStyle(color: Colors.white70),
        ),
      ],
    ),
  );
}

class BookingSectionCard extends StatelessWidget {
  const BookingSectionCard({
    required this.icon,
    required this.child,
    super.key,
  });
  final IconData icon;
  final Widget child;

  @override
  Widget build(BuildContext context) => Card(
    margin: const EdgeInsets.only(bottom: 16),
    child: Padding(
      padding: const EdgeInsets.all(20),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            padding: const EdgeInsets.all(10),
            decoration: BoxDecoration(
              color: BostaurusTheme.pale,
              borderRadius: BorderRadius.circular(12),
            ),
            child: Icon(icon, color: BostaurusTheme.accent),
          ),
          const SizedBox(height: 14),
          child,
        ],
      ),
    ),
  );
}

class BookedTestCard extends StatelessWidget {
  const BookedTestCard({required this.item, super.key});
  final BookedTest item;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(top: 16),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Icon(Icons.science_outlined, color: BostaurusTheme.accent),
            const SizedBox(width: 10),
            Expanded(
              child: Text(
                item.testName,
                style: Theme.of(context).textTheme.titleMedium,
              ),
            ),
            if (item.sourcePackageId == null) ...[
              const SizedBox(width: 8),
              Text(
                item.unitPrice.display,
                style: const TextStyle(fontWeight: FontWeight.w700),
              ),
            ],
          ],
        ),
        const SizedBox(height: 10),
        Wrap(
          spacing: 8,
          runSpacing: 6,
          children: [
            _chip(Icons.tag, item.testCode),
            if (item.definition.sampleType != null)
              _chip(Icons.science_outlined, item.definition.sampleType!),
            if (item.definition.quantity != null)
              _chip(Icons.scale_outlined, item.definition.quantity!),
            if (item.definition.turnaround != null)
              _chip(Icons.schedule, item.definition.turnaround!),
          ],
        ),
        if (item.definition.description?.isNotEmpty == true) ...[
          const SizedBox(height: 12),
          Text(item.definition.description!),
        ],
        if (item.definition.customerInstructions?.isNotEmpty == true ||
            item.definition.sampleInstructions?.isNotEmpty == true ||
            item.definition.parameters.isNotEmpty)
          ExpansionTile(
            tilePadding: EdgeInsets.zero,
            childrenPadding: const EdgeInsets.only(bottom: 12),
            title: const Text('Sample instructions & parameters'),
            children: [
              if (item.definition.sampleInstructions?.isNotEmpty == true)
                _note(
                  'Sample preparation',
                  item.definition.sampleInstructions!,
                ),
              if (item.definition.customerInstructions?.isNotEmpty == true)
                _note(
                  'Before sending your sample',
                  item.definition.customerInstructions!,
                ),
              ...item.definition.parameters.map(
                (parameter) => ListTile(
                  contentPadding: EdgeInsets.zero,
                  dense: true,
                  leading: const Icon(Icons.check_circle_outline, size: 20),
                  title: Text(parameter.name),
                  subtitle: parameter.reference == null
                      ? null
                      : Text('Reference: ${parameter.reference}'),
                  trailing: parameter.unit == null
                      ? null
                      : Text(parameter.unit!),
                ),
              ),
            ],
          ),
      ],
    ),
  );

  Widget _chip(IconData icon, String text) => Container(
    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 7),
    decoration: BoxDecoration(
      color: BostaurusTheme.soft,
      borderRadius: BorderRadius.circular(10),
    ),
    child: Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Icon(icon, size: 16, color: BostaurusTheme.accent),
        const SizedBox(width: 5),
        Flexible(child: Text(text, style: const TextStyle(fontSize: 12))),
      ],
    ),
  );

  Widget _note(String title, String text) => Padding(
    padding: const EdgeInsets.only(top: 12),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(title, style: const TextStyle(fontWeight: FontWeight.w600)),
        const SizedBox(height: 4),
        Text(text),
      ],
    ),
  );
}
