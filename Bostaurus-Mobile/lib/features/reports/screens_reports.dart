import 'package:bostaurus_mobile/app.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import 'reports.dart';

class ReportsScreen extends ConsumerStatefulWidget {
  const ReportsScreen({super.key});

  @override
  ConsumerState<ReportsScreen> createState() => _ReportsScreenState();
}

class _ReportsScreenState extends ConsumerState<ReportsScreen> {
  int _page = 1;

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: const Text('My Reports')),
    body: PageFrame(
      child: AsyncPanel<ReportPage>(
        value: ref.watch(reportsProvider(_page)),
        retry: () => ref.invalidate(reportsProvider(_page)),
        data: (result) => result.items.isEmpty && _page == 1
            ? const StateMessage(
                icon: Icons.description_outlined,
                title: 'No published reports yet',
                message:
                    'Your reports will appear here after laboratory review and publication.',
              )
            : ListView(
                children: [
                  ...result.items.map(
                    (report) => Padding(
                      padding: const EdgeInsets.only(bottom: 12),
                      child: InteractiveScaleCard(
                        padding: const EdgeInsets.all(16),
                        onTap: () => context.push(
                          '/reports/${Uri.encodeComponent(report.id)}',
                        ),
                        child: Row(
                          children: [
                            Container(
                              width: 52,
                              height: 52,
                              decoration: BoxDecoration(
                                color: BostaurusTheme.pale,
                                borderRadius: BorderRadius.circular(14),
                              ),
                              child: const Icon(
                                Icons.picture_as_pdf_rounded,
                                color: BostaurusTheme.navy,
                                size: 28,
                              ),
                            ),
                            const SizedBox(width: 14),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Row(
                                    children: [
                                      Expanded(
                                        child: Text(
                                          report.reportNumber,
                                          style: Theme.of(context).textTheme.titleMedium,
                                        ),
                                      ),
                                      BostaurusStatusBadge(
                                        'PUBLISHED',
                                        label: 'v${report.version.versionNumber}',
                                      ),
                                    ],
                                  ),
                                  const SizedBox(height: 4),
                                  Text(
                                    '${report.sampleName} · ${report.bookingNumber}',
                                    style: Theme.of(context).textTheme.bodyMedium,
                                  ),
                                  const SizedBox(height: 4),
                                  Text(
                                    'Published ${MaterialLocalizations.of(context).formatMediumDate(report.version.publishedAt.toLocal())}',
                                    style: Theme.of(context).textTheme.bodySmall,
                                  ),
                                ],
                              ),
                            ),
                            const SizedBox(width: 8),
                            const Icon(
                              Icons.arrow_forward_ios_rounded,
                              size: 16,
                              color: BostaurusTheme.muted,
                            ),
                          ],
                        ),
                      ),
                    ),
                  ),
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      TextButton(
                        onPressed: _page <= 1
                            ? null
                            : () => setState(() => _page--),
                        child: const Text('Previous'),
                      ),
                      Text('Page $_page'),
                      TextButton(
                        onPressed: _page * result.pageSize >= result.total
                            ? null
                            : () => setState(() => _page++),
                        child: const Text('Next'),
                      ),
                    ],
                  ),
                ],
              ),
      ),
    ),
  );
}

class ReportDetailScreen extends ConsumerStatefulWidget {
  const ReportDetailScreen({required this.id, super.key});

  final String id;

  @override
  ConsumerState<ReportDetailScreen> createState() => _ReportDetailScreenState();
}

class _ReportDetailScreenState extends ConsumerState<ReportDetailScreen> {
  bool _opening = false;
  bool _saving = false;

  Future<void> _open(CustomerReport report) async {
    if (_opening || _saving) return;
    setState(() => _opening = true);
    try {
      await ref
          .read(reportRepositoryProvider)
          .downloadAndOpen(
            report.id,
            report.reportNumber,
            report.version.versionNumber,
          );
    } catch (error) {
      if (mounted) showError(context, error);
    } finally {
      if (mounted) setState(() => _opening = false);
    }
  }

  Future<void> _download(CustomerReport report) async {
    if (_opening || _saving) return;
    setState(() => _saving = true);
    try {
      final location = await ref
          .read(reportRepositoryProvider)
          .downloadOnly(
            report.id,
            report.reportNumber,
            report.version.versionNumber,
          );
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Report saved: $location')),
        );
      }
    } catch (error) {
      if (mounted) showError(context, error);
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: const Text('Report details')),
    body: PageFrame(
      child: AsyncPanel<CustomerReport>(
        value: ref.watch(reportDetailProvider(widget.id)),
        retry: () => ref.invalidate(reportDetailProvider(widget.id)),
        data: (report) => ListView(
          children: [
            const Align(
              alignment: Alignment.centerLeft,
              child: BostaurusLogo(size: 120),
            ),
            const BostaurusStatusBadge('PUBLISHED', label: 'Published report'),
            const SizedBox(height: 16),
            Text(
              report.reportNumber,
              style: Theme.of(context).textTheme.headlineMedium,
            ),
            const SizedBox(height: 8),
            Text(
              '${report.sampleName} · ${report.sampleAccession ?? 'Sample'}',
            ),
            Text('Booking ${report.bookingNumber}'),
            Text(
              'Published ${MaterialLocalizations.of(context).formatMediumDate(report.version.publishedAt.toLocal())} · Version ${report.version.versionNumber}',
            ),
            const SizedBox(height: 16),
            Wrap(
              spacing: 12,
              runSpacing: 10,
              children: [
                FilledButton.icon(
                  onPressed: (_opening || _saving) ? null : () => _open(report),
                  icon: const Icon(Icons.picture_as_pdf_outlined),
                  label: Text(_opening ? 'Opening PDF…' : 'Download and open PDF'),
                ),
                OutlinedButton.icon(
                  onPressed: (_opening || _saving) ? null : () => _download(report),
                  icon: const Icon(Icons.download_outlined),
                  label: Text(_saving ? 'Downloading…' : 'Save Offline Copy'),
                ),
              ],
            ),
            const SizedBox(height: 24),
            Text('Results', style: Theme.of(context).textTheme.titleLarge),
            const SizedBox(height: 8),
            ...report.version.tests.map(
              (test) => Card(
                child: Padding(
                  padding: const EdgeInsets.all(16),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        test.name,
                        style: Theme.of(context).textTheme.titleMedium,
                      ),
                      Text(test.code),
                      const Divider(),
                      ...test.results.map(
                        (result) => ListTile(
                          contentPadding: EdgeInsets.zero,
                          title: Text(result.name),
                          subtitle: result.reference == null
                              ? null
                              : Text('Reference: ${result.reference}'),
                          trailing: Text(
                            '${result.value}${result.unit == null ? '' : ' ${result.unit}'}',
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ],
        ),
      ),
    ),
  );
}
