import 'package:bostaurus_mobile/app.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import 'notifications.dart';

class NotificationsScreen extends ConsumerStatefulWidget {
  const NotificationsScreen({super.key});

  @override
  ConsumerState<NotificationsScreen> createState() =>
      _NotificationsScreenState();
}

class _NotificationsScreenState extends ConsumerState<NotificationsScreen> {
  int currentPage = 1;

  @override
  Widget build(BuildContext context) {
    final page = ref.watch(notificationsProvider(currentPage));
    return Scaffold(
      appBar: AppBar(
        title: const Text('Notifications'),
        actions: [
          TextButton(
            onPressed: () async {
              try {
                await ref.read(notificationRepositoryProvider).markAllRead();
                if (mounted) ref.invalidate(notificationsProvider);
              } catch (error) {
                if (context.mounted) showError(context, error);
              }
            },
            child: const Text('Mark all read'),
          ),
        ],
      ),
      body: RefreshIndicator(
        onRefresh: () => ref.refresh(notificationsProvider(currentPage).future),
        child: page.when(
          loading: () => const Center(child: CircularProgressIndicator()),
          error: (error, _) => ListView(
            children: [
              const SizedBox(height: 160),
              StateMessage(
                icon: Icons.notifications_off_outlined,
                title: 'Could not load notifications',
                message: errorMessage(error),
                action: 'Retry',
                onAction: () =>
                    ref.invalidate(notificationsProvider(currentPage)),
              ),
            ],
          ),
          data: (data) => data.items.isEmpty
              ? ListView(
                  children: const [
                    SizedBox(height: 160),
                    StateMessage(
                      icon: Icons.notifications_none,
                      title: 'No notifications yet',
                      message: 'Updates about your bookings will appear here.',
                    ),
                  ],
                )
              : ListView.separated(
                  padding: const EdgeInsets.all(12),
                  itemCount: data.items.length + 1,
                  separatorBuilder: (_, _) => const SizedBox(height: 8),
                  itemBuilder: (context, index) {
                    if (index == data.items.length) {
                      return Row(
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: [
                          IconButton(
                            tooltip: 'Previous page',
                            onPressed: currentPage > 1
                                ? () => setState(() => currentPage--)
                                : null,
                            icon: const Icon(Icons.chevron_left),
                          ),
                          Text('Page ${data.page}'),
                          IconButton(
                            tooltip: 'Next page',
                            onPressed: data.page * data.pageSize < data.total
                                ? () => setState(() => currentPage++)
                                : null,
                            icon: const Icon(Icons.chevron_right),
                          ),
                        ],
                      );
                    }
                    final item = data.items[index];
                    return InteractiveScaleCard(
                      padding: const EdgeInsets.all(14),
                      borderColor: item.unread
                          ? BostaurusTheme.accent.withValues(alpha: 0.45)
                          : BostaurusTheme.border,
                      onTap: () async {
                        try {
                          if (item.unread) {
                            await ref
                                .read(notificationRepositoryProvider)
                                .markRead(item.id);
                          }
                          if (!mounted) return;
                          ref.invalidate(notificationsProvider);
                          final path = safeNotificationPath(item.path);
                          if (path != null && context.mounted) {
                            await context.push(path);
                          }
                        } catch (error) {
                          if (context.mounted) showError(context, error);
                        }
                      },
                      child: Row(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          LivelyIconBadge(
                            icon: item.unread
                                ? Icons.notifications_active_rounded
                                : Icons.notifications_none_rounded,
                            color: item.unread
                                ? BostaurusTheme.accent
                                : BostaurusTheme.muted,
                          ),
                          const SizedBox(width: 12),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Row(
                                  children: [
                                    Expanded(
                                      child: Text(
                                        item.title,
                                        style: TextStyle(
                                          fontSize: 14.5,
                                          fontWeight: item.unread
                                              ? FontWeight.w800
                                              : FontWeight.w600,
                                          color: BostaurusTheme.ink,
                                        ),
                                      ),
                                    ),
                                    if (item.unread)
                                      Container(
                                        width: 8,
                                        height: 8,
                                        decoration: const BoxDecoration(
                                          color: BostaurusTheme.accent,
                                          shape: BoxShape.circle,
                                        ),
                                      ),
                                  ],
                                ),
                                const SizedBox(height: 4),
                                Text(
                                  item.body,
                                  style: Theme.of(context).textTheme.bodySmall,
                                ),
                                const SizedBox(height: 6),
                                Text(
                                  MaterialLocalizations.of(context).formatMediumDate(item.createdAt.toLocal()),
                                  style: const TextStyle(fontSize: 11, color: BostaurusTheme.muted),
                                ),
                              ],
                            ),
                          ),
                        ],
                      ),
                    );
                  },
                ),
        ),
      ),
    );
  }
}
