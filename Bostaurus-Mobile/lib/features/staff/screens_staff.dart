import 'package:bostaurus_mobile/app.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../authentication/auth.dart';
import 'screens_staff_details.dart';
import 'staff.dart';

class StaffDashboardScreen extends ConsumerWidget {
  const StaffDashboardScreen({super.key});

  String _roleLabel(StaffUser staff) {
    if (staff.roles.contains('SUPER_ADMIN')) {
      return 'Super Admin';
    }
    if (staff.roles.contains('ADMIN')) {
      return 'Admin';
    }
    return 'Lab Assistant';
  }

  IconData _roleIcon(StaffUser staff) {
    if (staff.roles.contains('SUPER_ADMIN')) {
      return Icons.shield_outlined;
    }
    if (staff.roles.contains('ADMIN')) {
      return Icons.admin_panel_settings_outlined;
    }
    return Icons.science_outlined;
  }

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final staff = ref.watch(authControllerProvider).staff;
    if (staff == null) {
      return const Scaffold(body: Center(child: CircularProgressIndicator()));
    }
    return Scaffold(
      appBar: AppBar(
        title: Text('${_roleLabel(staff)} dashboard'),
        actions: [
          IconButton(
            tooltip: 'Notifications',
            onPressed: () => context.push('/staff/notifications'),
            icon: const Icon(Icons.notifications_outlined),
          ),
          IconButton(
            tooltip: 'Refresh',
            onPressed: () => ref.invalidate(staffDashboardProvider),
            icon: const Icon(Icons.refresh),
          ),
        ],
      ),
      body: PageFrame(
        child: AsyncPanel<StaffDashboard>(
          value: ref.watch(staffDashboardProvider),
          retry: () => ref.invalidate(staffDashboardProvider),
          data: (dashboard) => ListView(
            children: [
              Container(
                padding: const EdgeInsets.all(20),
                decoration: BoxDecoration(
                  gradient: const LinearGradient(
                    colors: [Color(0xFF073C78), Color(0xFF087CC1)],
                  ),
                  borderRadius: BorderRadius.circular(22),
                ),
                child: Row(
                  children: [
                    CircleAvatar(
                      radius: 30,
                      backgroundColor: Colors.white,
                      child: Icon(
                        _roleIcon(staff),
                        color: BostaurusTheme.blue,
                        size: 32,
                      ),
                    ),
                    const SizedBox(width: 16),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            'Welcome back, ${staff.name}',
                            style: Theme.of(context).textTheme.titleLarge
                                ?.copyWith(
                                  color: Colors.white,
                                  fontWeight: FontWeight.w700,
                                ),
                          ),
                          const SizedBox(height: 4),
                          Text(
                            _roleLabel(staff),
                            style: const TextStyle(color: Colors.white70),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(height: 8),
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: [
                  ...staff.roles.map(
                    (role) => Chip(label: Text(role.replaceAll('_', ' '))),
                  ),
                  Chip(
                    avatar: const Icon(Icons.location_on_outlined, size: 18),
                    label: Text(
                      dashboard.scope == 'GLOBAL'
                          ? 'All zones'
                          : '${staff.zones.length} assigned zone${staff.zones.length == 1 ? '' : 's'}',
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 24),
              Text('Work queue', style: Theme.of(context).textTheme.titleLarge),
              const SizedBox(height: 12),
              GridView.builder(
                shrinkWrap: true,
                physics: const NeverScrollableScrollPhysics(),
                gridDelegate: const SliverGridDelegateWithMaxCrossAxisExtent(
                  maxCrossAxisExtent: 260,
                  mainAxisExtent: 142,
                  crossAxisSpacing: 12,
                  mainAxisSpacing: 12,
                ),
                itemCount: dashboard.metrics.length,
                itemBuilder: (context, index) {
                  final metric = dashboard.metrics[index];
                  final warning =
                      metric.tone == 'warning' || metric.tone == 'critical';
                  return Card(
                    child: InkWell(
                      borderRadius: BorderRadius.circular(16),
                      onTap: () => context.go('/staff/workspaces'),
                      child: Padding(
                        padding: const EdgeInsets.all(16),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Icon(
                              warning
                                  ? Icons.warning_amber_rounded
                                  : Icons.task_alt,
                              color: warning
                                  ? Colors.orange.shade800
                                  : BostaurusTheme.blue,
                            ),
                            const Spacer(),
                            Text(
                              '${metric.value}',
                              style: Theme.of(context).textTheme.headlineMedium,
                            ),
                            Text(
                              metric.label,
                              maxLines: 2,
                              overflow: TextOverflow.ellipsis,
                            ),
                          ],
                        ),
                      ),
                    ),
                  );
                },
              ),
              const SizedBox(height: 24),
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Text(
                    'Role workspaces',
                    style: Theme.of(context).textTheme.titleLarge,
                  ),
                  TextButton(
                    onPressed: () => context.go('/staff/workspaces'),
                    child: const Text('View all'),
                  ),
                ],
              ),
              const SizedBox(height: 8),
              GridView.count(
                shrinkWrap: true,
                physics: const NeverScrollableScrollPhysics(),
                crossAxisCount: 2,
                childAspectRatio: 1.7,
                crossAxisSpacing: 12,
                mainAxisSpacing: 12,
                children: modulesFor(staff)
                    .take(6)
                    .map(
                      (module) => Card(
                        child: InkWell(
                          borderRadius: BorderRadius.circular(16),
                          onTap: () =>
                              context.push('/staff/workspace/${module.key}'),
                          child: Padding(
                            padding: const EdgeInsets.all(14),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              mainAxisAlignment: MainAxisAlignment.center,
                              children: [
                                const Icon(
                                  Icons.arrow_outward,
                                  color: BostaurusTheme.blue,
                                ),
                                const SizedBox(height: 8),
                                Text(
                                  module.label,
                                  maxLines: 2,
                                  overflow: TextOverflow.ellipsis,
                                  style: const TextStyle(
                                    fontWeight: FontWeight.w700,
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ),
                      ),
                    )
                    .toList(),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class StaffWorkspacesScreen extends ConsumerWidget {
  const StaffWorkspacesScreen({super.key});

  IconData _icon(String key) => switch (key) {
    'bookings' => Icons.event_note_outlined,
    'customers' => Icons.people_outline,
    'payments' => Icons.payments_outlined,
    'shipments' => Icons.local_shipping_outlined,
    'samples' => Icons.science_outlined,
    'laboratory' => Icons.biotech_outlined,
    'catalogue' => Icons.inventory_2_outlined,
    'service-areas' => Icons.map_outlined,
    'staff' => Icons.admin_panel_settings_outlined,
    'analytics' => Icons.analytics_outlined,
    _ => Icons.history_outlined,
  };

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final staff = ref.watch(authControllerProvider).staff;
    if (staff == null) {
      return const Scaffold(body: Center(child: CircularProgressIndicator()));
    }
    final modules = modulesFor(staff);
    return Scaffold(
      appBar: AppBar(title: const Text('Role workspaces')),
      body: PageFrame(
        child: ListView(
          children: modules
              .map(
                (module) => Card(
                  child: ListTile(
                    leading: CircleAvatar(
                      backgroundColor: BostaurusTheme.pale,
                      child: Icon(
                        _icon(module.key),
                        color: BostaurusTheme.blue,
                      ),
                    ),
                    title: Text(module.label),
                    subtitle: Text(module.permission.replaceAll(':', ' · ')),
                    trailing: const Icon(Icons.chevron_right),
                    onTap: () => context.push('/staff/workspace/${module.key}'),
                  ),
                ),
              )
              .toList(),
        ),
      ),
    );
  }
}

class StaffWorkspaceScreen extends ConsumerStatefulWidget {
  const StaffWorkspaceScreen({required this.moduleKey, super.key});
  final String moduleKey;
  @override
  ConsumerState<StaffWorkspaceScreen> createState() =>
      _StaffWorkspaceScreenState();
}

class _StaffWorkspaceScreenState extends ConsumerState<StaffWorkspaceScreen> {
  int _page = 1;

  String _title(Map<String, Object?> item) {
    for (final key in [
      'bookingNumber',
      'reportNumber',
      'accessionNumber',
      'sampleIdentifier',
      'trackingNumber',
      'fullName',
      'name',
      'label',
      'action',
      'code',
      'id',
    ]) {
      final value = item[key];
      if (value != null && value.toString().isNotEmpty) return value.toString();
    }
    return 'Workspace item';
  }

  String _subtitle(Map<String, Object?> item) {
    final values = <String>[];
    for (final key in ['status', 'email', 'phone', 'value', 'currency']) {
      final value = item[key];
      if (value != null && value.toString().isNotEmpty) {
        values.add(value.toString());
      }
    }
    return values.join(' · ');
  }

  @override
  Widget build(BuildContext context) {
    final moduleKey = widget.moduleKey;
    final module = moduleByKey(moduleKey);
    final staff = ref.watch(authControllerProvider).staff;
    if (staff == null) {
      return const Scaffold(body: Center(child: CircularProgressIndicator()));
    }
    if (module == null || !staff.can(module.permission)) {
      return const Scaffold(
        body: StateMessage(
          icon: Icons.lock_outline,
          title: 'Access restricted',
          message: 'Your assigned role does not include this workspace.',
        ),
      );
    }
    return Scaffold(
      appBar: AppBar(title: Text(module.label)),
      body: PageFrame(
        child: AsyncPanel<StaffWorkspace>(
          value: ref.watch(staffWorkspaceProvider((moduleKey, _page))),
          retry: () =>
              ref.invalidate(staffWorkspaceProvider((moduleKey, _page))),
          data: (workspace) => workspace.items.isEmpty
              ? StateMessage(
                  icon: Icons.inbox_outlined,
                  title: 'No ${module.label.toLowerCase()} found',
                  message: 'There is no work in this role and zone scope.',
                )
              : Column(
                  children: [
                    Expanded(
                      child: RefreshIndicator(
                        onRefresh: () async => ref.refresh(
                          staffWorkspaceProvider((moduleKey, _page)).future,
                        ),
                        child: ListView.builder(
                          itemCount: workspace.items.length,
                          itemBuilder: (context, index) {
                            final item = workspace.items[index];
                            final subtitle = _subtitle(item);
                            return Card(
                              child: ListTile(
                                title: Text(_title(item)),
                                subtitle: subtitle.isEmpty
                                    ? null
                                    : Text(subtitle),
                                leading: CircleAvatar(
                                  backgroundColor: BostaurusTheme.pale,
                                  child: Icon(
                                    moduleKey == 'laboratory'
                                        ? Icons.biotech_outlined
                                        : Icons.description_outlined,
                                  ),
                                ),
                                trailing: const Icon(Icons.chevron_right),
                                onTap: () {
                                  final id = item['id'];
                                  if (id is String &&
                                      ![
                                        'analytics',
                                        'audit',
                                        'service-areas',
                                      ].contains(moduleKey)) {
                                    context.push(
                                      '/staff/workspace/$moduleKey/${Uri.encodeComponent(id)}',
                                    );
                                  } else {
                                    showStaffItemPreview(context, item);
                                  }
                                },
                              ),
                            );
                          },
                        ),
                      ),
                    ),
                    if (workspace.total > workspace.pageSize)
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          TextButton(
                            onPressed: _page > 1
                                ? () => setState(() => _page--)
                                : null,
                            child: const Text('Previous'),
                          ),
                          Text('Page $_page'),
                          TextButton(
                            onPressed:
                                _page * workspace.pageSize < workspace.total
                                ? () => setState(() => _page++)
                                : null,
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
}

class StaffReportsScreen extends ConsumerStatefulWidget {
  const StaffReportsScreen({super.key});
  @override
  ConsumerState<StaffReportsScreen> createState() => _StaffReportsScreenState();
}

class _StaffReportsScreenState extends ConsumerState<StaffReportsScreen> {
  int _page = 1;
  String? _downloading;
  String? _processing;

  Future<void> _download(StaffReportSummary report) async {
    setState(() => _downloading = report.id);
    try {
      await ref.read(staffRepositoryProvider).downloadReport(report);
    } catch (error) {
      if (mounted) showError(context, error);
    } finally {
      if (mounted) setState(() => _downloading = null);
    }
  }

  Future<void> _runAction(
    StaffReportSummary report, {
    required String action,
  }) async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: Text('$action report'),
        content: Text(
          '$action ${report.reportNumber}? This updates the official report workflow.',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context, false),
            child: const Text('Cancel'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(context, true),
            child: Text(action),
          ),
        ],
      ),
    );
    if (confirmed != true || !mounted) return;
    setState(() => _processing = report.id);
    try {
      final repository = ref.read(staffRepositoryProvider);
      if (action == 'Verify') {
        await repository.verifyReport(report.id);
      } else {
        await repository.publishReport(report.id);
      }
      ref.invalidate(staffReportsProvider(_page));
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(
              '${report.reportNumber} ${action == 'Verify' ? 'verified' : 'published'}.',
            ),
          ),
        );
      }
    } catch (error) {
      if (mounted) showError(context, error);
    } finally {
      if (mounted) setState(() => _processing = null);
    }
  }

  @override
  Widget build(BuildContext context) {
    final staff = ref.watch(authControllerProvider).staff;
    if (staff == null) {
      return const Scaffold(body: Center(child: CircularProgressIndicator()));
    }
    return Scaffold(
      appBar: AppBar(title: const Text('Laboratory reports')),
      body: PageFrame(
        child: AsyncPanel<StaffReportPage>(
          value: ref.watch(staffReportsProvider(_page)),
          retry: () => ref.invalidate(staffReportsProvider(_page)),
          data: (result) => result.items.isEmpty
              ? const StateMessage(
                  icon: Icons.picture_as_pdf_outlined,
                  title: 'No reports found',
                  message: 'No reports are available in your assigned scope.',
                )
              : ListView(
                  children: [
                    ...result.items.map((report) {
                      final canVerify =
                          report.status == 'AWAITING_VERIFICATION' &&
                          staff.can('REPORT:VERIFY');
                      final canPublish =
                          report.status == 'VERIFIED' &&
                          staff.can('REPORT:PUBLISH');
                      final busy = _processing == report.id;
                      return Card(
                        child: Column(
                          children: [
                            ListTile(
                              leading: const Icon(
                                Icons.picture_as_pdf_outlined,
                              ),
                              title: Text(report.reportNumber),
                              subtitle: Text(
                                '${report.sampleName} · ${report.bookingNumber}\n${report.zoneName} · ${report.status.replaceAll('_', ' ')}',
                              ),
                              isThreeLine: true,
                              trailing: report.versionId == null
                                  ? null
                                  : IconButton(
                                      tooltip: 'Download PDF',
                                      onPressed:
                                          _downloading == null &&
                                              _processing == null
                                          ? () => _download(report)
                                          : null,
                                      icon: _downloading == report.id
                                          ? const SizedBox.square(
                                              dimension: 20,
                                              child: CircularProgressIndicator(
                                                strokeWidth: 2,
                                              ),
                                            )
                                          : const Icon(Icons.download_outlined),
                                    ),
                            ),
                            if (canVerify || canPublish)
                              Padding(
                                padding: const EdgeInsets.fromLTRB(
                                  16,
                                  0,
                                  16,
                                  12,
                                ),
                                child: Align(
                                  alignment: Alignment.centerRight,
                                  child: FilledButton.icon(
                                    onPressed:
                                        _processing == null &&
                                            _downloading == null
                                        ? () => _runAction(
                                            report,
                                            action: canVerify
                                                ? 'Verify'
                                                : 'Publish',
                                          )
                                        : null,
                                    icon: busy
                                        ? const SizedBox.square(
                                            dimension: 18,
                                            child: CircularProgressIndicator(
                                              strokeWidth: 2,
                                            ),
                                          )
                                        : Icon(
                                            canVerify
                                                ? Icons.verified_outlined
                                                : Icons.publish_outlined,
                                          ),
                                    label: Text(
                                      canVerify ? 'Verify' : 'Publish',
                                    ),
                                  ),
                                ),
                              ),
                          ],
                        ),
                      );
                    }),
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        TextButton(
                          onPressed: _page > 1
                              ? () => setState(() => _page--)
                              : null,
                          child: const Text('Previous'),
                        ),
                        Text('Page $_page'),
                        TextButton(
                          onPressed: _page * result.pageSize < result.total
                              ? () => setState(() => _page++)
                              : null,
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
}

class StaffProfileScreen extends ConsumerWidget {
  const StaffProfileScreen({super.key});
  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final staff = ref.watch(authControllerProvider).staff;
    if (staff == null) {
      return const Scaffold(body: Center(child: CircularProgressIndicator()));
    }
    return Scaffold(
      appBar: AppBar(title: const Text('Staff account')),
      body: PageFrame(
        child: ListView(
          children: [
            const Center(child: BostaurusLogo(size: 130)),
            const SizedBox(height: 16),
            Text(staff.name, style: Theme.of(context).textTheme.headlineMedium),
            if (staff.email != null) Text(staff.email!),
            const SizedBox(height: 20),
            Text(
              'Assigned roles',
              style: Theme.of(context).textTheme.titleMedium,
            ),
            Wrap(
              spacing: 8,
              children: staff.roles
                  .map((role) => Chip(label: Text(role.replaceAll('_', ' '))))
                  .toList(),
            ),
            const SizedBox(height: 16),
            Text('Zone access', style: Theme.of(context).textTheme.titleMedium),
            Text(
              staff.globalZoneAccess
                  ? 'All active zones'
                  : staff.zones.map((zone) => zone.name).join(', '),
            ),
            const SizedBox(height: 28),
            OutlinedButton.icon(
              onPressed: () => ref.read(authControllerProvider).logout(),
              icon: const Icon(Icons.logout),
              label: const Text('Sign out'),
            ),
          ],
        ),
      ),
    );
  }
}
