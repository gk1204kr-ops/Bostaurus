import 'package:bostaurus_mobile/app.dart';
import 'package:bostaurus_mobile/core/core.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'staff.dart';

String _label(String value) => value
    .replaceAllMapped(
      RegExp(r'([a-z])([A-Z])'),
      (match) => '${match[1]} ${match[2]}',
    )
    .replaceAll('_', ' ');

void showStaffItemPreview(BuildContext context, Map<String, Object?> item) {
  showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    showDragHandle: true,
    builder: (context) => SafeArea(
      child: SizedBox(
        height: MediaQuery.sizeOf(context).height * .75,
        child: ListView(
          padding: const EdgeInsets.all(20),
          children: [
            Text('Details', style: Theme.of(context).textTheme.headlineSmall),
            _RecordDetails(item),
          ],
        ),
      ),
    ),
  );
}

class _RecordDetails extends StatelessWidget {
  const _RecordDetails(this.data);
  final Map<String, Object?> data;
  @override
  Widget build(BuildContext context) => Column(
    children: data.entries
        .where(
          (entry) =>
              entry.value != null &&
              entry.key != 'id' &&
              !entry.key.endsWith('Id') &&
              !entry.key.endsWith('Hash') &&
              entry.key != 'imagePublicId',
        )
        .map((entry) {
          final value = entry.value;
          if (value is Map) {
            return Card(
              child: ExpansionTile(
                title: Text(_label(entry.key)),
                children: [
                  Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 8),
                    child: _RecordDetails(asObject(value)),
                  ),
                ],
              ),
            );
          }
          if (value is List) {
            return Card(
              child: ExpansionTile(
                title: Text('${_label(entry.key)} (${value.length})'),
                children: value
                    .map<Widget>(
                      (row) => row is Map
                          ? Padding(
                              padding: const EdgeInsets.all(8),
                              child: _RecordDetails(asObject(row)),
                            )
                          : ListTile(title: Text(row.toString())),
                    )
                    .toList(),
              ),
            );
          }
          return ListTile(
            dense: true,
            title: Text(
              _label(entry.key),
              style: const TextStyle(color: BostaurusTheme.muted, fontSize: 12),
            ),
            subtitle: SelectableText(
              value is bool ? (value ? 'Yes' : 'No') : value.toString(),
              style: const TextStyle(color: BostaurusTheme.navy, fontSize: 15),
            ),
          );
        })
        .toList(),
  );
}

class StaffItemScreen extends ConsumerStatefulWidget {
  const StaffItemScreen({required this.moduleKey, required this.id, super.key});
  final String moduleKey;
  final String id;
  @override
  ConsumerState<StaffItemScreen> createState() => _StaffItemScreenState();
}

class _StaffItemScreenState extends ConsumerState<StaffItemScreen> {
  bool _busy = false;
  Future<void> _action(
    String action,
    String label, {
    Map<String, Object?> body = const {},
  }) async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: Text(label),
        content: const Text('Apply this update to the laboratory record?'),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context, false),
            child: const Text('Cancel'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(context, true),
            child: const Text('Confirm'),
          ),
        ],
      ),
    );
    if (confirmed != true || !mounted) return;
    setState(() => _busy = true);
    try {
      await ref
          .read(staffRepositoryProvider)
          .action(
            moduleByKey(widget.moduleKey)!,
            widget.id,
            action,
            body: body,
          );
      ref.invalidate(staffDetailProvider((widget.moduleKey, widget.id)));
      ref.invalidate(staffWorkspaceProvider);
      ref.invalidate(staffDashboardProvider);
      if (mounted) {
        ScaffoldMessenger.of(
          context,
        ).showSnackBar(SnackBar(content: Text('$label complete.')));
      }
    } catch (error) {
      if (mounted) showError(context, error);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final module = moduleByKey(widget.moduleKey);
    final staff = ref.watch(authControllerProvider).staff;
    if (staff == null || module == null || !staff.can(module.permission)) {
      return const Scaffold(
        body: StateMessage(
          icon: Icons.lock_outline,
          title: 'Access restricted',
          message: 'Sign in with an assigned staff role.',
        ),
      );
    }
    final query = (widget.moduleKey, widget.id);
    return Scaffold(
      appBar: AppBar(
        title: Text('${module.label} details'),
        actions: [
          IconButton(
            tooltip: 'Refresh',
            onPressed: () => ref.invalidate(staffDetailProvider(query)),
            icon: const Icon(Icons.refresh),
          ),
        ],
      ),
      body: PageFrame(
        child: AsyncPanel<Map<String, Object?>>(
          value: ref.watch(staffDetailProvider(query)),
          retry: () => ref.invalidate(staffDetailProvider(query)),
          data: (record) => ListView(
            children: [
              if (record['status'] is String)
                Padding(
                  padding: const EdgeInsets.only(bottom: 12),
                  child: Align(
                    alignment: Alignment.centerLeft,
                    child: Chip(
                      label: Text(
                        stringValue(record['status']).replaceAll('_', ' '),
                      ),
                    ),
                  ),
                ),
              if (widget.moduleKey == 'laboratory') ...[
                if (record['status'] == 'QUEUED' && staff.can('LAB_TEST:START'))
                  FilledButton.icon(
                    onPressed: _busy
                        ? null
                        : () => _action('start', 'Start testing'),
                    icon: const Icon(Icons.play_arrow),
                    label: const Text('Start testing'),
                  ),
                if ([
                      'IN_PROGRESS',
                      'RESULTS_ENTERED',
                    ].contains(record['status']) &&
                    staff.can('LAB_RESULT:EDIT'))
                  FilledButton.icon(
                    onPressed: _busy
                        ? null
                        : () async {
                            await Navigator.of(context).push<void>(
                              MaterialPageRoute(
                                builder: (_) => StaffResultsEntryScreen(
                                  id: widget.id,
                                  record: record,
                                ),
                              ),
                            );
                            ref.invalidate(staffDetailProvider(query));
                          },
                    icon: const Icon(Icons.edit_note),
                    label: const Text('Enter test results'),
                  ),
                if (record['status'] == 'RESULTS_ENTERED' &&
                    staff.can('LAB_RESULT:SUBMIT'))
                  OutlinedButton(
                    onPressed: _busy
                        ? null
                        : () => _action('submit', 'Submit for review'),
                    child: const Text('Submit for review'),
                  ),
                if (record['status'] == 'SUBMITTED_FOR_REVIEW' &&
                    staff.can('LAB_RESULT:REVIEW'))
                  FilledButton(
                    onPressed: _busy
                        ? null
                        : () => _action('complete', 'Complete review'),
                    child: const Text('Complete review'),
                  ),
              ],
              if (widget.moduleKey == 'samples' &&
                  record['status'] == 'RECEIVED' &&
                  staff.can('SAMPLE:INTAKE'))
                FilledButton.icon(
                  onPressed: _busy
                      ? null
                      : () => _action('accept', 'Accept sample'),
                  icon: const Icon(Icons.verified_outlined),
                  label: const Text('Accept sample'),
                ),
              if (_busy) const LinearProgressIndicator(),
              Card(child: _RecordDetails(record)),
            ],
          ),
        ),
      ),
    );
  }
}

class StaffResultsEntryScreen extends ConsumerStatefulWidget {
  const StaffResultsEntryScreen({
    required this.id,
    required this.record,
    super.key,
  });
  final String id;
  final Map<String, Object?> record;
  @override
  ConsumerState<StaffResultsEntryScreen> createState() =>
      _StaffResultsEntryScreenState();
}

class _StaffResultsEntryScreenState
    extends ConsumerState<StaffResultsEntryScreen> {
  final _form = GlobalKey<FormState>();
  final _fields = <String, TextEditingController>{};
  bool _busy = false;
  late final List<Map<String, Object?>> _parameters;
  @override
  void initState() {
    super.initState();
    _parameters = asList(widget.record['parameters']).map(asObject).toList();
    for (final parameter in _parameters) {
      final value = parameter['value'] is Map
          ? asObject(parameter['value'])
          : <String, Object?>{};
      final initial =
          value['numericValue'] ??
          value['textValue'] ??
          value['booleanValue'] ??
          value['qualitativeValue'];
      _fields[stringValue(parameter['id'])] = TextEditingController(
        text: initial?.toString() ?? '',
      );
    }
  }

  @override
  void dispose() {
    for (final field in _fields.values) {
      field.dispose();
    }
    super.dispose();
  }

  Future<void> _save() async {
    if (!_form.currentState!.validate()) return;
    setState(() => _busy = true);
    try {
      final results = <Map<String, Object?>>[];
      for (final parameter in _parameters) {
        final id = stringValue(parameter['id']);
        final value = _fields[id]!.text.trim();
        if (value.isEmpty) continue;
        final key = switch (parameter['resultType']) {
          'NUMERIC' => 'numericValue',
          'BOOLEAN' => 'booleanValue',
          'QUALITATIVE' => 'qualitativeValue',
          _ => 'textValue',
        };
        results.add({
          'parameterId': id,
          key: key == 'booleanValue' ? value == 'true' : value,
        });
      }
      await ref.read(staffRepositoryProvider).saveResults(widget.id, results);
      ref.invalidate(staffDetailProvider(('laboratory', widget.id)));
      ref.invalidate(staffWorkspaceProvider);
      if (mounted) Navigator.pop(context);
    } catch (error) {
      if (mounted) showError(context, error);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: const Text('Enter test results')),
    body: PageFrame(
      child: Form(
        key: _form,
        child: ListView(
          children: [
            const Text(
              'Enter the measured value for each parameter. Required values are marked *.',
            ),
            const SizedBox(height: 16),
            ..._parameters.map((parameter) {
              final type = parameter['resultType'];
              final label =
                  '${parameter['name']}${parameter['isRequired'] == true ? ' *' : ''}';
              final field = _fields[stringValue(parameter['id'])]!;
              return Padding(
                padding: const EdgeInsets.only(bottom: 16),
                child: type == 'BOOLEAN'
                    ? DropdownButtonFormField<String>(
                        initialValue: field.text.isEmpty ? null : field.text,
                        decoration: InputDecoration(labelText: label),
                        items: const [
                          DropdownMenuItem(value: 'true', child: Text('Yes')),
                          DropdownMenuItem(value: 'false', child: Text('No')),
                        ],
                        onChanged: (value) => field.text = value ?? '',
                        validator: (value) =>
                            parameter['isRequired'] == true && value == null
                            ? 'Select a result.'
                            : null,
                      )
                    : TextFormField(
                        controller: field,
                        maxLength: type == 'NUMERIC'
                            ? 24
                            : (type == 'QUALITATIVE' ? 120 : 2000),
                        inputFormatters: type == 'NUMERIC'
                            ? [
                                FilteringTextInputFormatter.allow(
                                  RegExp(r'[0-9.\-]'),
                                ),
                              ]
                            : null,
                        keyboardType: type == 'NUMERIC'
                            ? const TextInputType.numberWithOptions(
                                decimal: true,
                                signed: true,
                              )
                            : TextInputType.text,
                        decoration: InputDecoration(
                          labelText: label,
                          suffixText: optionalString(parameter['unit']),
                        ),
                        validator: (value) {
                          if (parameter['isRequired'] == true &&
                              (value ?? '').trim().isEmpty) {
                            return 'Enter a result.';
                          }
                          if (type == 'NUMERIC' &&
                              (value ?? '').isNotEmpty &&
                              !RegExp(
                                r'^-?(?:0|[1-9][0-9]{0,11})(?:\.[0-9]{1,6})?$',
                              ).hasMatch(value!.trim())) {
                            return 'Enter a valid number (up to 6 decimal places).';
                          }
                          return null;
                        },
                      ),
              );
            }),
            FilledButton(
              onPressed: _busy ? null : _save,
              child: Text(_busy ? 'Saving…' : 'Save results'),
            ),
          ],
        ),
      ),
    ),
  );
}
