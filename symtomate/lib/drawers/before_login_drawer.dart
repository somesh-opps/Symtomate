import 'package:material_ui/material_ui.dart';

class BeforeLoginDrawer extends StatelessWidget {
  final VoidCallback onLoginOrSignup;

  const BeforeLoginDrawer({
    super.key,
    required this.onLoginOrSignup,
  });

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
                _DrawerTextOnlyItem(
                  label: 'Privacy',
                  onTap: () => Navigator.of(context).pop(),
                ),
                const SizedBox(height: 2),
                _DrawerTextOnlyItem(
                  label: 'Terms',
                  onTap: () => Navigator.of(context).pop(),
                ),
                const SizedBox(height: 2),
                _DrawerTextOnlyItem(
                  label: 'Support',
                  onTap: () => Navigator.of(context).pop(),
                ),
                const Expanded(child: SizedBox.expand()),
                const Text(
                  'Save your chat history, share chats,\nand personalize your experience.',
                  style: TextStyle(
                    color: Color(0xFFB9B9B9),
                    fontSize: 14,
                    height: 1.35,
                    fontFamily: 'Poppins',
                  ),
                ),
                const SizedBox(height: 14),
                GestureDetector(
                  onTap: () {
                    Navigator.of(context).pop();
                    onLoginOrSignup();
                  },
                  child: FractionallySizedBox(
                    widthFactor: 0.88,
                    child: Container(
                      padding: const EdgeInsets.symmetric(vertical: 13),
                      decoration: BoxDecoration(
                        color: const Color(0xFFE8E8E8),
                        borderRadius: BorderRadius.circular(26),
                      ),
                      child: const Center(
                        child: Text(
                          'Log in or sign up',
                          style: TextStyle(
                            color: Color(0xFF121212),
                            fontSize: 16,
                            fontWeight: FontWeight.w700,
                            fontFamily: 'Poppins',
                          ),
                        ),
                      ),
                    ),
                  ),
                ),
                const SizedBox(height: 6),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _DrawerTextOnlyItem extends StatelessWidget {
  final String label;
  final VoidCallback onTap;

  const _DrawerTextOnlyItem({required this.label, required this.onTap});

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: onTap,
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: 8),
        child: Text(
          label,
          style: const TextStyle(
            color: Color(0xFFB8B8B8),
            fontSize: 14,
            fontWeight: FontWeight.w500,
            fontFamily: 'Poppins',
          ),
        ),
      ),
    );
  }
}
