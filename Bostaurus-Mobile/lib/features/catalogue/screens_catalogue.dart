import 'dart:async';

import 'package:bostaurus_mobile/app.dart';
import 'package:bostaurus_mobile/features/bookings/bookings.dart';
import 'package:bostaurus_mobile/features/bookings/screens_bookings.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';
import 'catalogue.dart';

class TestsScreen extends ConsumerStatefulWidget {
  const TestsScreen({super.key});

  @override
  ConsumerState<TestsScreen> createState() => _TestsScreenState();
}

class _TestsScreenState extends ConsumerState<TestsScreen> {
  late final TextEditingController _search;
  Timer? _debounce;

  @override
  void initState() {
    super.initState();
    _search = TextEditingController(text: ref.read(testQueryProvider).search);
  }

  @override
  void dispose() {
    _debounce?.cancel();
    _search.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final query = ref.watch(testQueryProvider);
    final tests = ref.watch(testsProvider);
    final categories = ref.watch(categoriesProvider);
    return Scaffold(
      appBar: AppBar(
        title: const Text('Tests'),
        actions: [
          TextButton(
            onPressed: () => context.push('/packages'),
            child: const Text('Packages'),
          ),
          const BasketButton(),
        ],
      ),
      body: PageFrame(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            TextField(
              controller: _search,
              decoration: const InputDecoration(
                prefixIcon: Icon(Icons.search),
                labelText: 'Search published tests',
              ),
              onChanged: (value) {
                _debounce?.cancel();
                _debounce = Timer(const Duration(milliseconds: 350), () {
                  ref.read(testQueryProvider.notifier).state = ref
                      .read(testQueryProvider)
                      .copyWith(search: value.trim());
                });
              },
            ),
            const SizedBox(height: 12),
            SizedBox(
              height: 48,
              child: categories.when(
                data: (items) => ListView(
                  scrollDirection: Axis.horizontal,
                  children: [
                    Padding(
                      padding: const EdgeInsets.only(right: 8),
                      child: ChoiceChip(
                        label: const Text('All categories'),
                        selected: query.category == null,
                        onSelected: (_) =>
                            ref.read(testQueryProvider.notifier).state = query
                                .copyWith(clearCategory: true),
                      ),
                    ),
                    ...items.map(
                      (item) => Padding(
                        padding: const EdgeInsets.only(right: 8),
                        child: ChoiceChip(
                          label: Text(item.name),
                          selected: query.category == item.code,
                          onSelected: (_) =>
                              ref.read(testQueryProvider.notifier).state = query
                                  .copyWith(category: item.code),
                        ),
                      ),
                    ),
                  ],
                ),
                error: (error, stack) => TextButton(
                  onPressed: () => ref.invalidate(categoriesProvider),
                  child: const Text('Retry categories'),
                ),
                loading: () => const LinearProgressIndicator(),
              ),
            ),
            const SizedBox(height: 12),
            Expanded(
              child: AsyncPanel<List<LabTest>>(
                value: tests,
                retry: () => ref.invalidate(testsProvider),
                data: (items) => items.isEmpty
                    ? const StateMessage(
                        icon: Icons.science_outlined,
                        title: 'No matching tests',
                        message: 'Try another search or category.',
                      )
                    : ListView(
                        children: items
                            .map((item) => TestCard(test: item))
                            .toList(),
                      ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class TestCard extends ConsumerWidget {
  const TestCard({required this.test, super.key});
  final LabTest test;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final added = ref.watch(basketProvider).any(
      (item) => item.kind == BasketKind.test && item.id == test.id,
    );
    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: InteractiveScaleCard(
        padding: const EdgeInsets.all(14),
        onTap: () => context.push('/tests/${Uri.encodeComponent(test.code)}'),
        child: Row(
          children: [
            _TestImage(test: test, size: 68),
            const SizedBox(width: 14),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  if (test.category != null)
                    Text(
                      test.category!.name.toUpperCase(),
                      style: const TextStyle(
                        fontSize: 10.5,
                        fontWeight: FontWeight.w800,
                        color: BostaurusTheme.accent,
                        letterSpacing: 0.6,
                      ),
                    ),
                  const SizedBox(height: 3),
                  Text(test.name, style: Theme.of(context).textTheme.titleMedium),
                  const SizedBox(height: 6),
                  Wrap(
                    spacing: 6,
                    runSpacing: 4,
                    children: [
                      if (test.version?.sampleType != null)
                        _miniChip(Icons.science_outlined, test.version!.sampleType!),
                      if (test.version?.turnaroundHours != null)
                        _miniChip(Icons.schedule_rounded, '${test.version!.turnaroundHours}h TAT'),
                    ],
                  ),
                ],
              ),
            ),
            const SizedBox(width: 10),
            Column(
              crossAxisAlignment: CrossAxisAlignment.end,
              children: [
                if (test.price != null && test.price!.amount.isNotEmpty)
                  Text(
                    test.price!.display,
                    style: const TextStyle(
                      fontSize: 16,
                      fontWeight: FontWeight.w800,
                      color: BostaurusTheme.navy,
                    ),
                  ),
                const SizedBox(height: 8),
                if (test.id.isNotEmpty && test.price != null)
                  FilledButton(
                    style: FilledButton.styleFrom(
                      minimumSize: const Size(76, 36),
                      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                      backgroundColor: added ? BostaurusTheme.emerald : BostaurusTheme.navy,
                    ),
                    onPressed: () {
                      try {
                        if (added) {
                          ref.read(basketProvider.notifier).remove(BasketKind.test, test.id);
                        } else {
                          ref.read(basketProvider.notifier).add(BasketSelection.fromTest(test));
                        }
                      } catch (error) {
                        showError(context, error);
                      }
                    },
                    child: Text(added ? 'Added ✓' : '+ Add', style: const TextStyle(fontSize: 12.5)),
                  )
                else
                  const Icon(Icons.chevron_right_rounded, color: BostaurusTheme.muted),
              ],
            ),
          ],
        ),
      ),
    );
  }

  Widget _miniChip(IconData icon, String label) => Container(
    padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
    decoration: BoxDecoration(
      color: BostaurusTheme.soft,
      borderRadius: BorderRadius.circular(8),
    ),
    child: Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        Icon(icon, size: 12.5, color: BostaurusTheme.blue),
        const SizedBox(width: 4),
        Text(label, style: const TextStyle(fontSize: 11, color: BostaurusTheme.muted)),
      ],
    ),
  );
}

class TestDetailScreen extends ConsumerWidget {
  const TestDetailScreen({required this.code, super.key});
  final String code;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final detail = ref.watch(testDetailProvider(code));
    return Scaffold(
      appBar: AppBar(
        title: const Text('Test details'),
        actions: const [BasketButton()],
      ),
      body: PageFrame(
        child: AsyncPanel<LabTest>(
          value: detail,
          retry: () => ref.invalidate(testDetailProvider(code)),
          data: (test) {
            final version = test.version;
            return ListView(
              children: [
                ClipRRect(
                  borderRadius: BorderRadius.circular(20),
                  child: test.imageUrl == null
                      ? CategoryVisual(
                          name: test.category?.name ?? test.version?.sampleType,
                          height: 180,
                        )
                      : Image.network(
                          test.imageUrl!,
                          height: 220,
                          width: double.infinity,
                          fit: BoxFit.cover,
                          errorBuilder: (context, error, stackTrace) =>
                              CategoryVisual(
                                name: test.category?.name,
                                height: 180,
                              ),
                        ),
                ),
                const SizedBox(height: 20),
                Text(
                  test.name,
                  style: Theme.of(context).textTheme.headlineMedium,
                ),
                const SizedBox(height: 8),
                if (test.category != null) Text(test.category!.name),
                if (test.price != null && test.price!.amount.isNotEmpty) ...[
                  const SizedBox(height: 12),
                  Text(
                    test.price!.display,
                    style: Theme.of(context).textTheme.titleLarge,
                  ),
                ],
                const SizedBox(height: 16),
                FilledButton.icon(
                  onPressed: test.price == null
                      ? null
                      : () {
                          try {
                            ref
                                .read(basketProvider.notifier)
                                .add(BasketSelection.fromTest(test));
                            context.push('/basket');
                          } catch (error) {
                            showError(context, error);
                          }
                        },
                  icon: const Icon(Icons.add),
                  label: const Text('Add test to basket'),
                ),
                if (version?.description != null) ...[
                  const SizedBox(height: 20),
                  Text(version!.description!),
                ],
                const SizedBox(height: 20),
                if (version?.sampleType != null)
                  _DetailRow('Sample type', version!.sampleType!),
                if (version?.quantity != null)
                  _DetailRow('Sample quantity', version!.quantity!),
                if (version?.turnaround != null)
                  _DetailRow('Turnaround', version!.turnaround!),
                if (version?.sampleInstructions != null)
                  _DetailRow(
                    'Sample instructions',
                    version!.sampleInstructions!,
                  ),
                if (version?.customerInstructions != null)
                  _DetailRow(
                    'Customer instructions',
                    version!.customerInstructions!,
                  ),
                if (version != null && version.parameters.isNotEmpty) ...[
                  const SizedBox(height: 24),
                  Text(
                    'Parameters',
                    style: Theme.of(context).textTheme.titleLarge,
                  ),
                  const SizedBox(height: 8),
                  ...version.parameters.map(
                    (parameter) => Card(
                      child: ListTile(
                        title: Text(parameter.name),
                        subtitle: Text(
                          [
                            if (parameter.unit != null)
                              'Unit: ${parameter.unit!}',
                            if (parameter.reference != null)
                              'Reference: ${parameter.reference!}',
                          ].join('  •  '),
                        ),
                      ),
                    ),
                  ),
                ],
              ],
            );
          },
        ),
      ),
    );
  }
}

class PackagesScreen extends ConsumerWidget {
  const PackagesScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) => Scaffold(
    appBar: AppBar(
      title: const Text('Packages'),
      actions: const [BasketButton()],
    ),
    body: PageFrame(
      child: AsyncPanel<List<LabPackage>>(
        value: ref.watch(packagesProvider),
        retry: () => ref.invalidate(packagesProvider),
        data: (items) => items.isEmpty
            ? const StateMessage(
                icon: Icons.inventory_2_outlined,
                title: 'No packages yet',
                message: 'Published packages will appear here.',
              )
            : ListView(
                children: items
                    .map((item) => PackageCard(package: item))
                    .toList(),
              ),
      ),
    ),
  );
}

class PackageCard extends ConsumerWidget {
  const PackageCard({required this.package, super.key});
  final LabPackage package;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final added = ref.watch(basketProvider).any(
      (item) => item.kind == BasketKind.package && item.id == package.id,
    );
    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: InteractiveScaleCard(
        padding: const EdgeInsets.all(16),
        onTap: () => context.push('/packages/${Uri.encodeComponent(package.code)}'),
        child: Row(
          children: [
            Container(
              width: 56,
              height: 56,
              decoration: BoxDecoration(
                gradient: const LinearGradient(
                  colors: [BostaurusTheme.pale, Color(0xFFD5E9FF)],
                  begin: Alignment.topLeft,
                  end: Alignment.bottomRight,
                ),
                borderRadius: BorderRadius.circular(16),
              ),
              child: const Icon(
                Icons.inventory_2_rounded,
                color: BostaurusTheme.navy,
                size: 28,
              ),
            ),
            const SizedBox(width: 14),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    '${package.tests.length} TESTS INCLUDED',
                    style: const TextStyle(
                      fontSize: 10.5,
                      fontWeight: FontWeight.w800,
                      color: BostaurusTheme.emerald,
                      letterSpacing: 0.6,
                    ),
                  ),
                  const SizedBox(height: 3),
                  Text(package.name, style: Theme.of(context).textTheme.titleMedium),
                  if (package.description != null) ...[
                    const SizedBox(height: 4),
                    Text(
                      package.description!,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: Theme.of(context).textTheme.bodySmall,
                    ),
                  ],
                ],
              ),
            ),
            const SizedBox(width: 10),
            Column(
              crossAxisAlignment: CrossAxisAlignment.end,
              children: [
                if (package.price != null && package.price!.amount.isNotEmpty)
                  Text(
                    package.price!.display,
                    style: const TextStyle(
                      fontSize: 16,
                      fontWeight: FontWeight.w800,
                      color: BostaurusTheme.navy,
                    ),
                  ),
                const SizedBox(height: 8),
                if (package.price != null && package.tests.isNotEmpty)
                  FilledButton(
                    style: FilledButton.styleFrom(
                      minimumSize: const Size(76, 36),
                      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                      backgroundColor: added ? BostaurusTheme.emerald : BostaurusTheme.navy,
                    ),
                    onPressed: () {
                      try {
                        if (added) {
                          ref.read(basketProvider.notifier).remove(BasketKind.package, package.id);
                        } else {
                          ref.read(basketProvider.notifier).add(BasketSelection.fromPackage(package));
                        }
                      } catch (error) {
                        showError(context, error);
                      }
                    },
                    child: Text(added ? 'Added ✓' : '+ Add', style: const TextStyle(fontSize: 12.5)),
                  ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

class PackageDetailScreen extends ConsumerWidget {
  const PackageDetailScreen({required this.code, super.key});
  final String code;

  @override
  Widget build(BuildContext context, WidgetRef ref) => Scaffold(
    appBar: AppBar(
      title: const Text('Package details'),
      actions: const [BasketButton()],
    ),
    body: PageFrame(
      child: AsyncPanel<LabPackage>(
        value: ref.watch(packageDetailProvider(code)),
        retry: () => ref.invalidate(packageDetailProvider(code)),
        data: (item) => ListView(
          children: [
            const CategoryVisual(name: 'package', height: 140),
            const SizedBox(height: 20),
            Text(item.name, style: Theme.of(context).textTheme.headlineMedium),
            if (item.price != null && item.price!.amount.isNotEmpty) ...[
              const SizedBox(height: 12),
              Text(
                item.price!.display,
                style: Theme.of(context).textTheme.titleLarge,
              ),
            ],
            if (item.description != null) ...[
              const SizedBox(height: 16),
              Text(item.description!),
            ],
            const SizedBox(height: 16),
            FilledButton.icon(
              onPressed: item.price == null || item.tests.isEmpty
                  ? null
                  : () {
                      try {
                        ref
                            .read(basketProvider.notifier)
                            .add(BasketSelection.fromPackage(item));
                        context.push('/basket');
                      } catch (error) {
                        showError(context, error);
                      }
                    },
              icon: const Icon(Icons.add),
              label: const Text('Add package to basket'),
            ),
            const SizedBox(height: 28),
            Text(
              'Included tests',
              style: Theme.of(context).textTheme.titleLarge,
            ),
            const SizedBox(height: 8),
            if (item.tests.isEmpty)
              const Text('No tests listed for this package.'),
            ...item.tests.map(
              (test) => Padding(
                padding: const EdgeInsets.only(bottom: 10),
                child: InteractiveScaleCard(
                  padding: const EdgeInsets.all(14),
                  onTap: () => context.push('/tests/${Uri.encodeComponent(test.code)}'),
                  child: Row(
                    children: [
                      _TestImage(test: test, size: 52),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(test.name, style: Theme.of(context).textTheme.titleMedium),
                            if (test.category?.name != null)
                              Text(
                                test.category!.name,
                                style: Theme.of(context).textTheme.bodySmall,
                              ),
                          ],
                        ),
                      ),
                      const Icon(Icons.chevron_right_rounded, color: BostaurusTheme.muted),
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

class _DetailRow extends StatelessWidget {
  const _DetailRow(this.label, this.value);
  final String label;
  final String value;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.symmetric(vertical: 8),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(label, style: Theme.of(context).textTheme.labelLarge),
        const SizedBox(height: 4),
        Text(value),
      ],
    ),
  );
}

class _TestImage extends StatelessWidget {
  const _TestImage({required this.test, required this.size});
  final LabTest test;
  final double size;

  @override
  Widget build(BuildContext context) => ClipRRect(
    borderRadius: BorderRadius.circular(14),
    child: test.imageUrl == null
        ? Container(
            width: size,
            height: size,
            color: BostaurusTheme.pale,
            padding: const EdgeInsets.all(6),
            child: Center(
              child: CategoryTileBadge(
                name: test.category?.name ?? test.name,
                size: size * 0.72,
              ),
            ),
          )
        : Image.network(
            test.imageUrl!,
            width: size,
            height: size,
            fit: BoxFit.cover,
            errorBuilder: (context, error, stackTrace) => Container(
              width: size,
              height: size,
              color: BostaurusTheme.pale,
              padding: const EdgeInsets.all(6),
              child: Center(
                child: CategoryTileBadge(
                  name: test.category?.name ?? test.name,
                  size: size * 0.72,
                ),
              ),
            ),
          ),
  );
}
