import 'package:material_ui/material_ui.dart';

import '../user_session.dart';

class AfterLoginDrawer extends StatelessWidget {
  final UserSession user;
  final VoidCallback onNewChat;
  final VoidCallback onLogout;
  final ValueChanged<String>? onSelectChat;
  final List<dynamic> chatHistory;
  final bool isLoadingHistory;
  final Future<void> Function({
    required String sessionId,
    required String title,
    required int index,
  }) onDeleteChat;

  const AfterLoginDrawer({
    super.key,
    required this.user,
    required this.onNewChat,
    required this.onLogout,
    this.onSelectChat,
    required this.chatHistory,
    required this.isLoadingHistory,
    required this.onDeleteChat,
  });

  Future<void> _confirmDeleteChat(
    BuildContext context, {
    required String sessionId,
    required String title,
    required int index,
  }) async {
    final action = await showDialog<String>(
      context: context,
      builder: (dialogContext) {
        return AlertDialog(
          backgroundColor: const Color(0xFF111111),
          title: const Text(
            'want to delete the chat ?',
            style: TextStyle(
              color: Color(0xFFEAEAEA),
              fontFamily: 'Poppins',
              fontWeight: FontWeight.w600,
            ),
          ),
          content: Text(
            title,
            maxLines: 2,
            overflow: TextOverflow.ellipsis,
            style: const TextStyle(
              color: Color(0xFFAAAAAA),
              fontFamily: 'Poppins',
            ),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.of(dialogContext).pop('cancel'),
              child: const Text(
                'Cancel',
                style: TextStyle(color: Color(0xFFBDBDBD), fontFamily: 'Poppins'),
              ),
            ),
            TextButton(
              onPressed: () => Navigator.of(dialogContext).pop('delete'),
              child: const Text(
                'Delete',
                style: TextStyle(color: Color(0xFFFF6B6B), fontFamily: 'Poppins'),
              ),
            ),
          ],
        );
      },
    );

    if (action != 'delete') {
      return;
    }

    await onDeleteChat(sessionId: sessionId, title: title, index: index);
  }

  @override
  Widget build(BuildContext context) {
    return Drawer(
      width: MediaQuery.of(context).size.width * 0.78,
      backgroundColor: Colors.transparent,
      elevation: 0,
      child: Container(
        color: const Color(0xFF000000),
        child: SafeArea(
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text(
                  'Symtomate',
                  style: TextStyle(
                    color: Color(0xFFF4F4F4),
                    fontSize: 39,
                    fontWeight: FontWeight.w700,
                    fontFamily: 'Poppins',
                  ),
                ),
                const SizedBox(height: 12),
                Container(
                  height: 1,
                  color: const Color(0xFF141414),
                ),
                const SizedBox(height: 18),
                const Text(
                  'Recents',
                  style: TextStyle(
                    color: Color(0xFF9A9A9A),
                    fontSize: 17,
                    fontWeight: FontWeight.w600,
                    fontFamily: 'Poppins',
                  ),
                ),
                const SizedBox(height: 12),
                if (isLoadingHistory)
                  const Expanded(
                    child: Center(
                      child: CircularProgressIndicator(
                        strokeWidth: 2,
                        color: Color(0xFF9AA7B7),
                      ),
                    ),
                  )
                else
                  Expanded(
                    child: ListView.separated(
                      itemCount: chatHistory.length,
                      separatorBuilder: (_, _) => const SizedBox(height: 6),
                      itemBuilder: (context, index) {
                        final chat = chatHistory[index] as Map<String, dynamic>;
                        final title = (chat['title'] ?? 'Untitled Chat').toString();
                        final sessionId = (chat['session_id'] ?? '').toString();

                        return GestureDetector(
                          onTap: sessionId.isEmpty
                              ? null
                              : () {
                                  Navigator.of(context).pop();
                                  onSelectChat?.call(sessionId);
                                },
                          onLongPress: sessionId.isEmpty
                              ? null
                              : () {
                                  _confirmDeleteChat(
                                    context,
                                    sessionId: sessionId,
                                    title: title,
                                    index: index,
                                  );
                                },
                          child: Container(
                            padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 8),
                            child: Row(
                              children: [
                                Expanded(
                                  child: Text(
                                    title,
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    style: const TextStyle(
                                      color: Color(0xFFEAEAEA),
                                      fontSize: 19,
                                      fontWeight: FontWeight.w500,
                                      fontFamily: 'Poppins',
                                    ),
                                  ),
                                ),
                              ],
                            ),
                          ),
                        );
                      },
                    ),
                  ),
                const SizedBox(height: 10),
                Row(
                  children: [
                    Expanded(
                      child: _DrawerButton(
                        label: 'Logout',
                        icon: Icons.logout_rounded,
                        onTap: () {
                          Navigator.of(context).pop();
                          onLogout();
                        },
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: _DrawerButton(
                        label: 'New chat',
                        icon: Icons.mode_edit_outline_outlined,
                        isPrimary: true,
                        onTap: () {
                          Navigator.of(context).pop();
                          onNewChat();
                        },
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _DrawerButton extends StatefulWidget {
  final String label;
  final IconData icon;
  final bool isPrimary;
  final VoidCallback onTap;

  const _DrawerButton({
    required this.label,
    required this.icon,
    this.isPrimary = false,
    required this.onTap,
  });

  @override
  State<_DrawerButton> createState() => _DrawerButtonState();
}

class _DrawerButtonState extends State<_DrawerButton> {
  bool _pressed = false;

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTapDown: (_) => setState(() => _pressed = true),
      onTapUp: (_) {
        setState(() => _pressed = false);
        widget.onTap();
      },
      onTapCancel: () => setState(() => _pressed = false),
      child: AnimatedScale(
        scale: _pressed ? 0.97 : 1.0,
        duration: const Duration(milliseconds: 120),
        child: Container(
          width: double.infinity,
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(12),
            color: widget.isPrimary
                ? Colors.white
                : const Color(0xFFE9EDF1).withValues(alpha: 0.04),
            border: Border.all(
              width: 1,
              color: widget.isPrimary
                  ? Colors.transparent
                  : const Color(0xFFE9EDF1).withValues(alpha: 0.08),
            ),
            boxShadow: widget.isPrimary
                ? [
                    BoxShadow(
                      color: Colors.white.withValues(alpha: 0.20),
                      blurRadius: 12,
                      spreadRadius: -2,
                      offset: const Offset(0, 4),
                    ),
                  ]
                : null,
          ),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Icon(
                widget.icon,
                color: widget.isPrimary
                    ? const Color(0xFF040607)
                    : const Color(0xFFB5C2CF),
                size: 16,
              ),
              const SizedBox(width: 8),
              Text(
                widget.label,
                style: TextStyle(
                  color: widget.isPrimary
                      ? const Color(0xFF040607)
                      : const Color(0xFFD2D8DE),
                  fontSize: 13,
                  fontWeight: FontWeight.w500,
                  fontFamily: 'Poppins',
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
