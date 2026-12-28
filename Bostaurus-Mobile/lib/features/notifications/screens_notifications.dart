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
                    return Card(
                      child: ListTile(
                        leading: Icon(
                          item.unread
                              ? Icons.notifications_active_outlined
                              : Icons.notifications_none,
                        ),
                        title: Text(
                          item.title,
                          style: TextStyle(
                            fontWeight: item.unread
                                ? FontWeight.w700
                                : FontWeight.w500,
                          ),
                        ),
                        subtitle: Text(
                          '${item.body}\n${item.createdAt.toLocal()}',
                        ),
                        isThreeLine: true,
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
                      ),
                    );
                  },
                ),
        ),
      ),
    );
  }
}
