// ignore_for_file: unused_element, unused_field, unused_parameter

import 'dart:typed_data';

import 'package:material_ui/material_ui.dart';
import 'package:image_picker/image_picker.dart';
import 'package:uuid/uuid.dart';
import 'api_service.dart';
import 'voice_service.dart';
import 'drawers/after_login_drawer.dart';
import 'drawers/before_login_drawer.dart';
import 'login_page.dart';
import 'profile_page.dart';
import 'settings_page.dart';
import 'user_session.dart';

void main() {
  runApp(const MyApp());
}

class MyApp extends StatelessWidget {
  const MyApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      debugShowCheckedModeBanner: false,
      title: 'Symtomate',
      theme: ThemeData(
        useMaterial3: true,
        scaffoldBackgroundColor: const Color(0xFF040607),
        textTheme: const TextTheme(
          headlineMedium: TextStyle(
            color: Color(0xFFE9EDF1),
            fontSize: 32,
            fontWeight: FontWeight.w700,
            letterSpacing: -0.5,
            fontFamily: 'Poppins',
          ),
          titleMedium: TextStyle(
            color: Color(0xFFC9D1D9),
            fontSize: 16,
            fontWeight: FontWeight.w500,
            fontFamily: 'Poppins',
          ),
          bodyMedium: TextStyle(
            color: Color(0xFFAAB6C3),
            fontSize: 14,
            fontWeight: FontWeight.w500,
            fontFamily: 'Poppins',
          ),
        ),
      ),
      home: const AssistantHomePage(),
    );
  }
}

class AssistantHomePage extends StatefulWidget {
  const AssistantHomePage({super.key});

  @override
  State<AssistantHomePage> createState() => _AssistantHomePageState();
}

class _AssistantHomePageState extends State<AssistantHomePage>
    with SingleTickerProviderStateMixin {
  static final RegExp _goodbyeIntentPattern = RegExp(
    r'\b(bye|goodbye|see\s*you|see\s*ya|take\s*care|later|gn|good\s*night)\b',
    caseSensitive: false,
  );

  final TextEditingController _promptController = TextEditingController();
  final ScrollController _chatScrollController = ScrollController();
  final List<_ChatMessage> _messages = [];
  List<dynamic> _chatHistory = <dynamic>[];
  bool _isLoadingChatHistory = false;
  bool _hasLoadedChatHistory = false;
  late final AnimationController _pulseController;
  final UserSessionManager _sessionManager = UserSessionManager();
  late String _currentSessionId;
  final VoiceService _voiceService = VoiceService();
  final ImagePicker _imagePicker = ImagePicker();
  bool _isRecording = false;
  bool _isTranscribing = false;
  String? _pendingImagePath;
  Uint8List? _pendingImageBytes;
  String? _pendingImageName;

  @override
  void initState() {
    super.initState();
    _pulseController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 2800),
    )..repeat(reverse: true);
    _currentSessionId = const Uuid().v4();
    if (_sessionManager.isLoggedIn && _sessionManager.currentUser != null) {
      _loadChatHistoryOnce();
    }
  }

  @override
  void dispose() {
    _promptController.dispose();
    _chatScrollController.dispose();
    _pulseController.dispose();
    _voiceService.dispose();
    super.dispose();
  }

  bool _isGoodbyeIntent(String text) {
    return _goodbyeIntentPattern.hasMatch(text);
  }

  String _buildGoodbyeMessage({String? name}) {
    final String displayName = (name ?? '').trim();
    if (displayName.isNotEmpty) {
      return 'Goodbye, $displayName. Take care, stay hydrated, and reach out any time you need support.';
    }
    return 'Goodbye for now. Take care, stay hydrated, and come back any time you need support.';
  }

  String _extractAssistantReply(ApiResponse response) {
    if (!response.success) {
      return 'I could not generate a reply right now. Please try again in a moment.';
    }

    final String reply =
        (response.data['reply'] ??
                response.data['response'] ??
                response.message)
            .toString()
            .trim();

    if (reply.isNotEmpty) {
      return reply;
    }

    return 'I am here to help. Share your symptoms, how long they have lasted, and any medicines you are taking.';
  }

  Future<void> _saveMessageIfLoggedIn({
    required String text,
    required String role,
  }) async {
    if (!_sessionManager.isLoggedIn) {
      return;
    }

    try {
      final response = await ApiService.sendChatMessage(
        userId: _sessionManager.currentUser!.userId,
        sessionId: _currentSessionId,
        text: text,
        role: role,
      );

      if (!response.success && mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text('Failed to save $role message: ${response.message}'),
            duration: const Duration(seconds: 2),
          ),
        );
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text('Error saving $role message: $e'),
            duration: const Duration(seconds: 2),
          ),
        );
      }
    }
  }

  void _submitPrompt([String? input]) async {
    final String text = (input ?? _promptController.text).trim();
    final bool hasText = text.isNotEmpty;
    final bool hasImage =
        _pendingImagePath != null && _pendingImagePath!.trim().isNotEmpty;
    if (!hasText && !hasImage) {
      return;
    }

    final String? selectedImagePath = _pendingImagePath;
    final Uint8List? selectedImageBytes = _pendingImageBytes;
    final String? selectedImageName = _pendingImageName;

    setState(() {
      _messages.add(
        _ChatMessage(
          role: _ChatMessageRole.user,
          text: text,
          timestamp: DateTime.now(),
          localImageBytes: selectedImageBytes,
        ),
      );
      _pendingImagePath = null;
      _pendingImageBytes = null;
      _pendingImageName = null;
    });
    _promptController.clear();

    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!_chatScrollController.hasClients) {
        return;
      }
      _chatScrollController.animateTo(
        _chatScrollController.position.maxScrollExtent,
        duration: const Duration(milliseconds: 280),
        curve: Curves.easeOut,
      );
    });

    bool userMessagePersisted = false;
    String? imageAssistantReply;
    if (selectedImagePath != null && selectedImagePath.trim().isNotEmpty) {
      final imageResponse = await ApiService.sendImageMessage(
        imagePath: selectedImagePath,
        userId: _sessionManager.isLoggedIn
            ? _sessionManager.currentUser?.userId
            : null,
        sessionId: _currentSessionId,
        text: hasText ? text : null,
      );

      userMessagePersisted =
          imageResponse.success && _sessionManager.isLoggedIn;

      if (imageResponse.success) {
        imageAssistantReply = _extractAssistantReply(imageResponse);
      }

      if (!imageResponse.success && mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text(imageResponse.message),
            duration: const Duration(seconds: 2),
          ),
        );
      }
    }

    if (hasText && !userMessagePersisted) {
      await _saveMessageIfLoggedIn(text: text, role: 'user');
    }

    final String assistantReply;
    if (hasText && _isGoodbyeIntent(text)) {
      assistantReply = _buildGoodbyeMessage(
        name: _sessionManager.currentUser?.name,
      );
    } else if (imageAssistantReply != null) {
      assistantReply = imageAssistantReply;
    } else if (hasText) {
      final response = await ApiService.generateReply(message: text);
      if (!mounted) {
        return;
      }
      assistantReply = _extractAssistantReply(response);
    } else {
      final String imageLabel = (selectedImageName ?? 'image').trim();
      assistantReply =
          'Image uploaded. I received $imageLabel. You can add details about symptoms or ask a question now.';
    }

    setState(() {
      _messages.add(
        _ChatMessage(
          role: _ChatMessageRole.assistant,
          text: assistantReply,
          timestamp: DateTime.now(),
        ),
      );
    });

    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!_chatScrollController.hasClients) {
        return;
      }
      _chatScrollController.animateTo(
        _chatScrollController.position.maxScrollExtent,
        duration: const Duration(milliseconds: 280),
        curve: Curves.easeOut,
      );
    });

    await _saveMessageIfLoggedIn(text: assistantReply, role: 'assistant');
  }

  Future<void> _handleAddImagePressed() async {
    try {
      final XFile? image = await _imagePicker.pickImage(
        source: ImageSource.gallery,
        imageQuality: 90,
      );
      if (image == null) {
        return;
      }

      final Uint8List imageBytes = await image.readAsBytes();
      if (!mounted) {
        return;
      }

      setState(() {
        _pendingImagePath = image.path;
        _pendingImageBytes = imageBytes;
        _pendingImageName = image.name;
      });
    } catch (e) {
      if (!mounted) {
        return;
      }
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text('Failed to pick image: $e'),
          duration: const Duration(seconds: 2),
        ),
      );
    }
  }

  Future<void> _handleMicPressed() async {
    if (_isTranscribing) return;

    if (!_isRecording) {
      try {
        await _voiceService.startRecording();
        setState(() => _isRecording = true);
      } catch (e) {
        debugPrint('Failed to start recording: $e');
      }
    } else {
      try {
        setState(() => _isTranscribing = true);
        final audioPath = await _voiceService.stopRecording();

        if (audioPath != null && audioPath.isNotEmpty) {
          final transcript = await _voiceService.transcribeAudio(audioPath);

          if (mounted && transcript.isNotEmpty) {
            setState(() {
              _promptController.text = transcript;
              _isRecording = false;
              _isTranscribing = false;
            });
          } else {
            setState(() {
              _isRecording = false;
              _isTranscribing = false;
            });
          }
        }
      } catch (e) {
        setState(() {
          _isRecording = false;
          _isTranscribing = false;
        });
        debugPrint('Transcription error: $e');
      }
    }
  }

  void _startNewChat() {
    setState(() {
      _messages.clear();
      _currentSessionId = const Uuid().v4();
    });
    _promptController.clear();
  }

  void _handleLogout() {
    final String goodbyeMessage = _buildGoodbyeMessage(
      name: _sessionManager.currentUser?.name,
    );

    setState(() {
      _sessionManager.logout();
      _messages.clear();
      _chatHistory = <dynamic>[];
      _isLoadingChatHistory = false;
      _hasLoadedChatHistory = false;
    });

    if (!mounted) {
      return;
    }

    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(goodbyeMessage),
        duration: const Duration(seconds: 3),
        behavior: SnackBarBehavior.floating,
      ),
    );
  }

  void _handleLoginSuccess(UserSession user) {
    setState(() {
      _sessionManager.setUser(user);
      _chatHistory = <dynamic>[];
      _isLoadingChatHistory = false;
      _hasLoadedChatHistory = false;
    });
    _startNewChat();
    _loadChatHistoryOnce();
  }

  Future<void> _loadChatHistoryOnce() async {
    if (!_sessionManager.isLoggedIn || _sessionManager.currentUser == null) {
      return;
    }
    if (_hasLoadedChatHistory || _isLoadingChatHistory) {
      return;
    }

    setState(() => _isLoadingChatHistory = true);

    final response = await ApiService.getChatHistory(
      userId: _sessionManager.currentUser!.userId,
      limit: 20,
    );

    if (!mounted) {
      return;
    }

    setState(() {
      if (response.success) {
        _chatHistory = List<dynamic>.from(
          response.data['chat_history'] ?? <dynamic>[],
        );
        _hasLoadedChatHistory = true;
      }
      _isLoadingChatHistory = false;
    });
  }

  Future<void> _deleteChatFromCache({
    required String sessionId,
    required String title,
    required int index,
  }) async {
    if (!_sessionManager.isLoggedIn || _sessionManager.currentUser == null) {
      return;
    }

    final response = await ApiService.deleteChatSession(
      userId: _sessionManager.currentUser!.userId,
      sessionId: sessionId,
    );

    if (!mounted) {
      return;
    }

    if (response.success) {
      setState(() {
        if (index >= 0 && index < _chatHistory.length) {
          _chatHistory.removeAt(index);
        }
      });
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Chat history deleted'),
          duration: Duration(seconds: 1),
        ),
      );
    } else {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(response.message),
          duration: const Duration(seconds: 2),
        ),
      );
    }
  }

  Future<void> _openSavedChat(String sessionId) async {
    if (!_sessionManager.isLoggedIn || _sessionManager.currentUser == null) {
      return;
    }

    final response = await ApiService.getChatSession(
      userId: _sessionManager.currentUser!.userId,
      sessionId: sessionId,
    );

    if (!response.success) {
      if (mounted) {
        ScaffoldMessenger.of(
          context,
        ).showSnackBar(SnackBar(content: Text(response.message)));
      }
      return;
    }

    final chat = response.data['chat'];
    if (chat is! Map<String, dynamic>) {
      return;
    }

    final rawMessages = (chat['messages'] as List?) ?? <dynamic>[];
    final loadedMessages = <_ChatMessage>[];
    for (final msg in rawMessages) {
      if (msg is! Map) {
        continue;
      }
      final roleValue = (msg['role'] ?? 'user').toString();
      final role = roleValue == 'assistant'
          ? _ChatMessageRole.assistant
          : _ChatMessageRole.user;
      final text = (msg['text'] ?? '').toString();
      final imageUrl = (msg['image_url'] ?? '').toString().trim();
      if (text.trim().isEmpty && imageUrl.isEmpty) {
        continue;
      }
      loadedMessages.add(
        _ChatMessage(
          role: role,
          text: text,
          timestamp: DateTime.now(),
          imageUrl: imageUrl.isEmpty ? null : imageUrl,
        ),
      );
    }

    if (!mounted) {
      return;
    }

    setState(() {
      _currentSessionId = sessionId;
      _messages
        ..clear()
        ..addAll(loadedMessages);
    });

    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!_chatScrollController.hasClients) {
        return;
      }
      _chatScrollController.jumpTo(
        _chatScrollController.position.maxScrollExtent,
      );
    });
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      drawer: _sessionManager.isLoggedIn && _sessionManager.currentUser != null
          ? AfterLoginDrawer(
              user: _sessionManager.currentUser!,
              onNewChat: _startNewChat,
              onLogout: _handleLogout,
              onSelectChat: _openSavedChat,
              chatHistory: _chatHistory,
              isLoadingHistory: _isLoadingChatHistory,
              onDeleteChat: _deleteChatFromCache,
            )
          : BeforeLoginDrawer(
              onLoginOrSignup: () {
                Navigator.of(context).push(
                  PageRouteBuilder(
                    pageBuilder: (_, _, _) =>
                        LoginPage(onLoginSuccess: _handleLoginSuccess),
                    transitionsBuilder: (_, anim, _, child) {
                      return FadeTransition(opacity: anim, child: child);
                    },
                    transitionDuration: const Duration(milliseconds: 300),
                  ),
                );
              },
            ),
      body: Stack(
        children: [
          // Solid background (no gradient)
          const Positioned.fill(child: ColoredBox(color: Color(0xFF040607))),
          SafeArea(
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 10),
              child: Column(
                children: [
                  _TopBar(
                    isLoggedIn: _sessionManager.isLoggedIn,
                    user: _sessionManager.currentUser,
                    onLoginPressed: () {
                      Navigator.of(context).push(
                        MaterialPageRoute(
                          builder: (context) =>
                              LoginPage(onLoginSuccess: _handleLoginSuccess),
                        ),
                      );
                    },
                    onLogout: _handleLogout,
                  ),
                  const SizedBox(height: 14),
                  Expanded(
                    child: AnimatedSwitcher(
                      duration: const Duration(milliseconds: 240),
                      child: _messages.isEmpty
                          ? _EmptyConversationState(
                              key: const ValueKey('empty-chat'),
                              pulseController: _pulseController,
                            )
                          : _ChatMessageList(
                              key: const ValueKey('chat-thread'),
                              controller: _chatScrollController,
                              messages: _messages,
                            ),
                    ),
                  ),
                  const SizedBox(height: 12),
                  _PromptBar(
                    controller: _promptController,
                    onSubmit: _submitPrompt,
                    onAddPressed: _handleAddImagePressed,
                    onMicPressed: _handleMicPressed,
                    isRecording: _isRecording,
                    isTranscribing: _isTranscribing,
                    selectedImageBytes: _pendingImageBytes,
                    selectedImageName: _pendingImageName,
                    onClearSelectedImage: () {
                      setState(() {
                        _pendingImagePath = null;
                        _pendingImageBytes = null;
                        _pendingImageName = null;
                      });
                    },
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _TopBar extends StatefulWidget {
  final bool isLoggedIn;
  final UserSession? user;
  final VoidCallback onLoginPressed;
  final VoidCallback onLogout;

  const _TopBar({
    required this.isLoggedIn,
    this.user,
    required this.onLoginPressed,
    required this.onLogout,
  });

  @override
  State<_TopBar> createState() => _TopBarState();
}

class _TopBarState extends State<_TopBar> {
  @override
  Widget build(BuildContext context) {
    return TweenAnimationBuilder<double>(
      tween: Tween(begin: 0, end: 1),
      duration: const Duration(milliseconds: 600),
      curve: Curves.easeOut,
      builder: (context, value, child) {
        return Opacity(opacity: value, child: child);
      },
      child: Row(
        children: [
          _CircularIconButton(
            icon: Icons.menu_rounded,
            onTap: () => Scaffold.of(context).openDrawer(),
          ),
          const Spacer(),
          if (!widget.isLoggedIn) ...[
            GestureDetector(
              onTap: widget.onLoginPressed,
              child: Container(
                padding: const EdgeInsets.symmetric(
                  horizontal: 24,
                  vertical: 10,
                ),
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: BorderRadius.circular(20),
                ),
                child: const Text(
                  'Login',
                  style: TextStyle(
                    color: Color(0xFF040607),
                    fontSize: 14,
                    fontWeight: FontWeight.w600,
                    fontFamily: 'Poppins',
                  ),
                ),
              ),
            ),
          ] else ...[
            _CircularIconButton(
              icon: Icons.edit_rounded,
              onTap: () {
                ScaffoldMessenger.of(context).showSnackBar(
                  const SnackBar(
                    content: Text('Edit profile'),
                    behavior: SnackBarBehavior.floating,
                    backgroundColor: Color(0xFF1B2430),
                  ),
                );
              },
            ),
            const SizedBox(width: 10),
            _CircularIconButton(
              icon: Icons.more_vert_rounded,
              onTap: () async {
                final value = await showMenu<String>(
                  context: context,
                  position: const RelativeRect.fromLTRB(1000, 50, 0, 0),
                  items: [
                    PopupMenuItem<String>(
                      value: 'profile',
                      child: Row(
                        children: const [
                          Icon(
                            Icons.person_rounded,
                            color: Color(0xFFD2D8DE),
                            size: 20,
                          ),
                          SizedBox(width: 12),
                          Text(
                            'Profile',
                            style: TextStyle(
                              color: Color(0xFFE3EAF2),
                              fontSize: 14,
                              fontFamily: 'Poppins',
                            ),
                          ),
                        ],
                      ),
                    ),
                    PopupMenuItem<String>(
                      value: 'settings',
                      child: Row(
                        children: const [
                          Icon(
                            Icons.settings_rounded,
                            color: Color(0xFFD2D8DE),
                            size: 20,
                          ),
                          SizedBox(width: 12),
                          Text(
                            'Settings',
                            style: TextStyle(
                              color: Color(0xFFE3EAF2),
                              fontSize: 14,
                              fontFamily: 'Poppins',
                            ),
                          ),
                        ],
                      ),
                    ),
                    PopupMenuItem<String>(
                      value: 'logout',
                      child: Row(
                        children: const [
                          Icon(
                            Icons.logout_rounded,
                            color: Color(0xFFD2D8DE),
                            size: 20,
                          ),
                          SizedBox(width: 12),
                          Text(
                            'Logout',
                            style: TextStyle(
                              color: Color(0xFFE3EAF2),
                              fontSize: 14,
                              fontFamily: 'Poppins',
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                  color: const Color(0xFF141A23),
                  elevation: 8,
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(12),
                  ),
                );
                if (value == null || !context.mounted) return;
                if (value == 'profile') {
                  if (widget.user == null) return;
                  Navigator.of(context).push(
                    MaterialPageRoute(
                      builder: (_) => ProfilePage(user: widget.user!),
                    ),
                  );
                } else if (value == 'settings') {
                  Navigator.of(context).push(
                    MaterialPageRoute(builder: (_) => const SettingsPage()),
                  );
                } else if (value == 'logout') {
                  widget.onLogout();
                }
              },
            ),
          ],
        ],
      ),
    );
  }
}

class _ActionChip extends StatefulWidget {
  final IconData icon;
  final String label;

  const _ActionChip({required this.icon, required this.label});

  @override
  State<_ActionChip> createState() => _ActionChipState();
}

class _ActionChipState extends State<_ActionChip> {
  bool _pressed = false;

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTapDown: (_) => setState(() => _pressed = true),
      onTapUp: (_) => setState(() => _pressed = false),
      onTapCancel: () => setState(() => _pressed = false),
      child: AnimatedScale(
        scale: _pressed ? 0.94 : 1.0,
        duration: const Duration(milliseconds: 120),
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 200),
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
          decoration: BoxDecoration(
            color: _pressed
                ? Colors.white.withValues(alpha: 0.08)
                : const Color(0xFFE9EDF1).withValues(alpha: 0.03),
            borderRadius: BorderRadius.circular(22),
            border: Border.all(
              color: _pressed
                  ? Colors.white.withValues(alpha: 0.25)
                  : const Color(0xFFE9EDF1).withValues(alpha: 0.08),
              width: 1,
            ),
          ),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(widget.icon, color: Colors.white, size: 17),
              const SizedBox(width: 7),
              Text(
                widget.label,
                style: const TextStyle(
                  color: Color(0xFFAAB6C3),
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

class _PromptBar extends StatelessWidget {
  final TextEditingController controller;
  final ValueChanged<String> onSubmit;
  final VoidCallback? onAddPressed;
  final VoidCallback? onMicPressed;
  final bool isRecording;
  final bool isTranscribing;
  final Uint8List? selectedImageBytes;
  final String? selectedImageName;
  final VoidCallback? onClearSelectedImage;

  const _PromptBar({
    required this.controller,
    required this.onSubmit,
    this.onAddPressed,
    this.onMicPressed,
    this.isRecording = false,
    this.isTranscribing = false,
    this.selectedImageBytes,
    this.selectedImageName,
    this.onClearSelectedImage,
  });

  @override
  Widget build(BuildContext context) {
    final bool hasSelectedImage = selectedImageBytes != null;

    return Container(
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(28),
        boxShadow: [
          BoxShadow(
            color: Colors.white.withValues(alpha: 0.06),
            blurRadius: 24,
            spreadRadius: 2,
            offset: const Offset(0, 4),
          ),
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.35),
            blurRadius: 20,
            offset: const Offset(0, 8),
          ),
        ],
      ),
      child: Container(
        width: double.infinity,
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 11),
        decoration: BoxDecoration(
          color: const Color(0xFF141A23),
          borderRadius: BorderRadius.circular(28),
          border: Border.all(
            color: Colors.white.withValues(alpha: 0.12),
            width: 1.2,
          ),
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            if (hasSelectedImage) ...[
              Row(
                children: [
                  ClipRRect(
                    borderRadius: BorderRadius.circular(10),
                    child: Image.memory(
                      selectedImageBytes!,
                      width: 44,
                      height: 44,
                      fit: BoxFit.cover,
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Text(
                      selectedImageName?.trim().isNotEmpty == true
                          ? selectedImageName!
                          : 'Image selected',
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(
                        color: Color(0xFFE3EAF2),
                        fontSize: 13,
                        fontWeight: FontWeight.w500,
                        fontFamily: 'Poppins',
                      ),
                    ),
                  ),
                  const SizedBox(width: 8),
                  GestureDetector(
                    onTap: onClearSelectedImage,
                    child: const Icon(
                      Icons.close_rounded,
                      color: Color(0xFF8A95A3),
                      size: 18,
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 10),
            ],
            Row(
              children: [
                GestureDetector(
                  onTap: onAddPressed,
                  child: Container(
                    width: 32,
                    height: 32,
                    decoration: BoxDecoration(
                      borderRadius: BorderRadius.circular(10),
                      color: const Color(0xFFE9EDF1).withValues(alpha: 0.05),
                    ),
                    child: const Icon(
                      Icons.add_rounded,
                      color: Color(0xFF8A95A3),
                      size: 22,
                    ),
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: TextField(
                    controller: controller,
                    onSubmitted: onSubmit,
                    textInputAction: TextInputAction.send,
                    cursorColor: Colors.white,
                    style: const TextStyle(
                      color: Color(0xFFE3EAF2),
                      fontSize: 15,
                      fontFamily: 'Poppins',
                    ),
                    decoration: const InputDecoration(
                      isDense: true,
                      border: InputBorder.none,
                      hintText: 'Ask anything...',
                      hintStyle: TextStyle(
                        color: Color(0xFF596573),
                        fontSize: 15,
                        fontFamily: 'Poppins',
                      ),
                    ),
                  ),
                ),
                GestureDetector(
                  onTap: onMicPressed,
                  child: Container(
                    width: 32,
                    height: 32,
                    decoration: BoxDecoration(
                      borderRadius: BorderRadius.circular(10),
                      color: isRecording
                          ? Colors.red.withValues(alpha: 0.3)
                          : const Color(0xFFE9EDF1).withValues(alpha: 0.05),
                    ),
                    child: Icon(
                      isRecording ? Icons.mic_rounded : Icons.mic_none_rounded,
                      color: isRecording ? Colors.red : const Color(0xFF8A95A3),
                      size: isRecording ? 20 : 18,
                    ),
                  ),
                ),
                const SizedBox(width: 8),
                ValueListenableBuilder<TextEditingValue>(
                  valueListenable: controller,
                  builder: (context, value, child) {
                    final bool enabled =
                        value.text.trim().isNotEmpty || hasSelectedImage;
                    return GestureDetector(
                      onTap: enabled ? () => onSubmit(value.text) : null,
                      child: AnimatedContainer(
                        duration: const Duration(milliseconds: 200),
                        width: 32,
                        height: 32,
                        decoration: BoxDecoration(
                          borderRadius: BorderRadius.circular(10),
                          color: enabled
                              ? Colors.white
                              : const Color(0xFF2A3040),
                          boxShadow: enabled
                              ? [
                                  BoxShadow(
                                    color: Colors.white.withValues(alpha: 0.3),
                                    blurRadius: 10,
                                    spreadRadius: -1,
                                  ),
                                ]
                              : null,
                        ),
                        child: Icon(
                          Icons.arrow_upward_rounded,
                          color: enabled
                              ? Colors.black
                              : const Color(0xFF596573),
                          size: 16,
                        ),
                      ),
                    );
                  },
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

class _EmptyConversationState extends StatelessWidget {
  final AnimationController pulseController;

  const _EmptyConversationState({super.key, required this.pulseController});

  @override
  Widget build(BuildContext context) {
    return Center(
      child: SingleChildScrollView(
        physics: const BouncingScrollPhysics(),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            TweenAnimationBuilder<double>(
              tween: Tween(begin: 0, end: 1),
              duration: const Duration(milliseconds: 700),
              curve: Curves.easeOutBack,
              builder: (context, value, child) {
                return Opacity(
                  opacity: value.clamp(0.0, 1.0),
                  child: Transform.scale(
                    scale: 0.5 + value * 0.5,
                    child: child,
                  ),
                );
              },
              child: AnimatedBuilder(
                animation: pulseController,
                builder: (context, child) {
                  final double scale = 1.0 + pulseController.value * 0.04;
                  return Transform.scale(scale: scale, child: child);
                },
                child: Container(
                  width: 72,
                  height: 72,
                  decoration: BoxDecoration(
                    borderRadius: BorderRadius.circular(20),
                    color: Colors.white,
                    boxShadow: [
                      BoxShadow(
                        color: Colors.white.withValues(alpha: 0.35),
                        blurRadius: 28,
                        spreadRadius: 4,
                      ),
                      BoxShadow(
                        color: Colors.white.withValues(alpha: 0.15),
                        blurRadius: 40,
                        spreadRadius: 8,
                      ),
                    ],
                  ),
                  child: const Icon(
                    Icons.favorite_rounded,
                    color: Colors.white,
                    size: 32,
                  ),
                ),
              ),
            ),
            const SizedBox(height: 28),
            Text(
              "Hello, I'm Symtomate",
              style: Theme.of(context).textTheme.titleMedium?.copyWith(
                fontSize: 26,
                fontWeight: FontWeight.w700,
                color: const Color(0xFFE9EDF1),
                height: 1.3,
              ),
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: 6),
            Text(
              'Your personal health assistant',
              style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                fontSize: 15,
                color: const Color(0xFF8A95A3),
              ),
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: 12),
            Text(
              'What can I help with?',
              style: Theme.of(context).textTheme.headlineMedium?.copyWith(
                fontSize: 18,
                color: const Color(0xFF6B7685),
              ),
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: 24),
            Wrap(
              alignment: WrapAlignment.center,
              spacing: 10,
              runSpacing: 10,
              children: const [
                _ActionChip(
                  icon: Icons.auto_awesome_mosaic_outlined,
                  label: 'Analyze image',
                ),
                _ActionChip(icon: Icons.medication_outlined, label: 'Symptoms'),
                _ActionChip(icon: Icons.history_rounded, label: 'History'),
                _ActionChip(icon: Icons.more_horiz_rounded, label: 'More'),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

class _ChatMessageList extends StatelessWidget {
  final ScrollController controller;
  final List<_ChatMessage> messages;

  const _ChatMessageList({
    super.key,
    required this.controller,
    required this.messages,
  });

  @override
  Widget build(BuildContext context) {
    return ListView.separated(
      controller: controller,
      physics: const BouncingScrollPhysics(),
      padding: const EdgeInsets.only(top: 8, bottom: 8),
      itemCount: messages.length,
      separatorBuilder: (_, _) => const SizedBox(height: 12),
      itemBuilder: (context, index) {
        final _ChatMessage message = messages[index];
        final bool isUser = message.role == _ChatMessageRole.user;
        final bool hasImage =
            message.localImageBytes != null ||
            (message.imageUrl != null && message.imageUrl!.trim().isNotEmpty);

        return Row(
          mainAxisAlignment: isUser
              ? MainAxisAlignment.end
              : MainAxisAlignment.start,
          crossAxisAlignment: CrossAxisAlignment.end,
          children: [
            Flexible(
              child: Container(
                constraints: const BoxConstraints(maxWidth: 300),
                padding: const EdgeInsets.symmetric(
                  horizontal: 16,
                  vertical: 13,
                ),
                decoration: BoxDecoration(
                  gradient: null,
                  color: isUser
                      ? const Color(0xFF003A76)
                      : const Color(0xFF121923),
                  borderRadius: BorderRadius.circular(isUser ? 34 : 18),
                  border: Border.all(
                    color: isUser
                        ? const Color(0xFF0A4A8C)
                        : const Color(0xFFE9EDF1).withValues(alpha: 0.07),
                  ),
                  boxShadow: isUser
                      ? [
                          BoxShadow(
                            color: const Color(
                              0xFF003A76,
                            ).withValues(alpha: 0.42),
                            blurRadius: 14,
                            spreadRadius: -1,
                            offset: const Offset(0, 5),
                          ),
                        ]
                      : null,
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    if (hasImage)
                      Padding(
                        padding: EdgeInsets.only(
                          bottom: message.text.trim().isEmpty ? 0 : 10,
                        ),
                        child: ClipRRect(
                          borderRadius: BorderRadius.circular(12),
                          child: message.localImageBytes != null
                              ? Image.memory(
                                  message.localImageBytes!,
                                  fit: BoxFit.cover,
                                  width: 220,
                                  height: 160,
                                )
                              : Image.network(
                                  message.imageUrl!,
                                  fit: BoxFit.cover,
                                  width: 220,
                                  height: 160,
                                ),
                        ),
                      ),
                    if (message.text.trim().isNotEmpty)
                      Text(
                        message.text,
                        style: TextStyle(
                          color: isUser
                              ? const Color(0xFFEFF5FF)
                              : const Color(0xFFE3EAF2),
                          fontSize: 15,
                          height: 1.35,
                          fontWeight: FontWeight.w500,
                          fontFamily: 'Poppins',
                        ),
                      ),
                  ],
                ),
              ),
            ),
          ],
        );
      },
    );
  }
}

class _MessageAvatar extends StatelessWidget {
  final bool isUser;

  const _MessageAvatar({required this.isUser});

  @override
  Widget build(BuildContext context) {
    return Container(
      width: 30,
      height: 30,
      decoration: BoxDecoration(
        shape: BoxShape.circle,
        color: isUser ? const Color(0xFF7E8792) : const Color(0xFF1B2430),
        border: Border.all(
          color: isUser
              ? Colors.transparent
              : const Color(0xFFE9EDF1).withValues(alpha: 0.08),
        ),
      ),
      child: Icon(
        isUser ? Icons.person_rounded : Icons.favorite_rounded,
        size: 16,
        color: isUser ? const Color(0xFFEDEFF2) : const Color(0xFF99C7FF),
      ),
    );
  }
}

enum _ChatMessageRole { user, assistant }

class _ChatMessage {
  final _ChatMessageRole role;
  final String text;
  final DateTime timestamp;
  final String? imageUrl;
  final Uint8List? localImageBytes;

  const _ChatMessage({
    required this.role,
    required this.text,
    required this.timestamp,
    this.imageUrl,
    this.localImageBytes,
  });
}

class _CircularIconButton extends StatefulWidget {
  final IconData icon;
  final VoidCallback? onTap;

  const _CircularIconButton({required this.icon, this.onTap});

  @override
  State<_CircularIconButton> createState() => _CircularIconButtonState();
}

class _CircularIconButtonState extends State<_CircularIconButton> {
  bool _pressed = false;

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTapDown: (_) => setState(() => _pressed = true),
      onTapUp: (_) {
        setState(() => _pressed = false);
        widget.onTap?.call();
      },
      onTapCancel: () => setState(() => _pressed = false),
      child: AnimatedScale(
        scale: _pressed ? 0.90 : 1.0,
        duration: const Duration(milliseconds: 100),
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 200),
          width: 38,
          height: 38,
          decoration: BoxDecoration(
            color: _pressed
                ? Colors.white.withValues(alpha: 0.10)
                : const Color(0xFFE9EDF1).withValues(alpha: 0.04),
            borderRadius: BorderRadius.circular(12),
            border: Border.all(
              color: _pressed
                  ? Colors.white.withValues(alpha: 0.20)
                  : const Color(0xFFE9EDF1).withValues(alpha: 0.08),
              width: 1,
            ),
          ),
          child: Icon(widget.icon, color: const Color(0xFFD2D8DE), size: 18),
        ),
      ),
    );
  }
}

class _AppDrawer extends StatefulWidget {
  final VoidCallback onNewChat;
  final bool isLoggedIn;
  final UserSession? user;
  final VoidCallback? onLogout;
  final ValueChanged<String>? onSelectChat;

  const _AppDrawer({required this.onNewChat, required this.isLoggedIn})
    : user = null,
      onLogout = null,
      onSelectChat = null;

  @override
  State<_AppDrawer> createState() => _AppDrawerState();
}

class _AppDrawerState extends State<_AppDrawer> with TickerProviderStateMixin {
  late final AnimationController _slideController;
  late final AnimationController _glowController;
  late final List<Animation<double>> _itemAnimations;
  List<dynamic> _chatHistory = [];
  bool _loadingHistory = false;

  @override
  void initState() {
    super.initState();
    _slideController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 700),
    );
    _glowController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 2400),
    )..repeat(reverse: true);

    _itemAnimations = List.generate(4, (i) {
      return CurvedAnimation(
        parent: _slideController,
        curve: Interval(
          0.1 + i * 0.15,
          0.5 + i * 0.15,
          curve: Curves.easeOutCubic,
        ),
      );
    });

    _slideController.forward();

    // Load chat history if user is logged in
    if (widget.isLoggedIn && widget.user != null) {
      _loadChatHistory();
    }
  }

  Future<void> _loadChatHistory() async {
    setState(() => _loadingHistory = true);
    try {
      final response = await ApiService.getChatHistory(
        userId: widget.user!.userId,
        limit: 20,
      );
      if (response.success && mounted) {
        setState(() {
          _chatHistory = response.data['chat_history'] ?? [];
          _loadingHistory = false;
        });
      } else if (mounted) {
        setState(() => _loadingHistory = false);
      }
    } catch (e) {
      if (mounted) {
        setState(() => _loadingHistory = false);
      }
    }
  }

  Future<void> _confirmDeleteChat({
    required String sessionId,
    required String title,
    required int index,
  }) async {
    if (widget.user == null || sessionId.isEmpty) {
      return;
    }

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
                style: TextStyle(
                  color: Color(0xFFBDBDBD),
                  fontFamily: 'Poppins',
                ),
              ),
            ),
            TextButton(
              onPressed: () => Navigator.of(dialogContext).pop('delete'),
              child: const Text(
                'Delete',
                style: TextStyle(
                  color: Color(0xFFFF6B6B),
                  fontFamily: 'Poppins',
                ),
              ),
            ),
          ],
        );
      },
    );

    if (action != 'delete') {
      return;
    }

    final response = await ApiService.deleteChatSession(
      userId: widget.user!.userId,
      sessionId: sessionId,
    );

    if (!mounted) {
      return;
    }

    if (response.success) {
      setState(() {
        if (index >= 0 && index < _chatHistory.length) {
          _chatHistory.removeAt(index);
        }
      });
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Chat history deleted'),
          duration: Duration(seconds: 1),
        ),
      );
    } else {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(response.message),
          duration: const Duration(seconds: 2),
        ),
      );
    }
  }

  @override
  void dispose() {
    _slideController.dispose();
    _glowController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Drawer(
      width: MediaQuery.of(context).size.width,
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
                if (widget.isLoggedIn) ...[
                  Container(height: 1, color: const Color(0xFF141414)),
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
                  if (_loadingHistory)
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
                        itemCount: _chatHistory.length,
                        separatorBuilder: (_, _) => const SizedBox(height: 6),
                        itemBuilder: (context, index) {
                          final chat =
                              _chatHistory[index] as Map<String, dynamic>;
                          final title = (chat['title'] ?? 'Untitled Chat')
                              .toString();
                          final sessionId = (chat['session_id'] ?? '')
                              .toString();

                          return GestureDetector(
                            onTap: sessionId.isEmpty
                                ? null
                                : () {
                                    Navigator.of(context).pop();
                                    widget.onSelectChat?.call(sessionId);
                                  },
                            onLongPress: sessionId.isEmpty
                                ? null
                                : () {
                                    _confirmDeleteChat(
                                      sessionId: sessionId,
                                      title: title,
                                      index: index,
                                    );
                                  },
                            child: Container(
                              padding: const EdgeInsets.symmetric(
                                horizontal: 6,
                                vertical: 8,
                              ),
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
                ] else ...[
                  Container(height: 1, color: const Color(0xFF141414)),
                  const SizedBox(height: 18),
                  Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      _DrawerTextOnlyItem(label: 'Privacy', onTap: () {}),
                      const SizedBox(height: 2),
                      _DrawerTextOnlyItem(label: 'Terms', onTap: () {}),
                      const SizedBox(height: 2),
                      _DrawerTextOnlyItem(label: 'Support', onTap: () {}),
                    ],
                  ),
                  const Expanded(child: SizedBox.expand()),
                ],
                if (!widget.isLoggedIn) ...[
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
                      Navigator.of(context).push(
                        PageRouteBuilder(
                          pageBuilder: (_, _, _) =>
                              LoginPage(onLoginSuccess: null),
                          transitionsBuilder: (_, anim, _, child) {
                            return FadeTransition(opacity: anim, child: child);
                          },
                          transitionDuration: const Duration(milliseconds: 300),
                        ),
                      );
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
                ] else ...[
                  GestureDetector(
                    onTap: () {
                      Navigator.of(context).pop();
                      widget.onNewChat();
                    },
                    child: Align(
                      alignment: Alignment.centerRight,
                      child: Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 22,
                          vertical: 12,
                        ),
                        decoration: BoxDecoration(
                          color: const Color(0xFF1277DB),
                          borderRadius: BorderRadius.circular(26),
                        ),
                        child: const Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Icon(
                              Icons.mode_edit_outline_outlined,
                              color: Colors.white,
                              size: 18,
                            ),
                            SizedBox(width: 10),
                            Text(
                              'Chat',
                              style: TextStyle(
                                color: Colors.white,
                                fontSize: 22,
                                fontWeight: FontWeight.w600,
                                fontFamily: 'Poppins',
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                  ),
                  const SizedBox(height: 6),
                ],
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildAnimatedItem(int index, Widget child) {
    return AnimatedBuilder(
      animation: _itemAnimations[index],
      builder: (context, _) {
        return Transform.translate(
          offset: Offset(-30 * (1 - _itemAnimations[index].value), 0),
          child: Opacity(opacity: _itemAnimations[index].value, child: child),
        );
      },
    );
  }

  Widget _buildNewChatButton(BuildContext context) {
    final Animation<double> appearAnimation = CurvedAnimation(
      parent: _slideController,
      curve: const Interval(0.35, 1.0, curve: Curves.easeOutCubic),
    );

    return AnimatedBuilder(
      animation: appearAnimation,
      builder: (context, child) {
        return Opacity(
          opacity: appearAnimation.value,
          child: Transform.translate(
            offset: Offset(0, 30 * (1 - appearAnimation.value)),
            child: child,
          ),
        );
      },
      child: GestureDetector(
        onTap: () {
          Navigator.of(context).pop();
          widget.onNewChat();
        },
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 12),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(24),
            color: Colors.white,
            boxShadow: [
              BoxShadow(
                color: Colors.white.withValues(alpha: 0.35),
                blurRadius: 16,
                spreadRadius: -2,
                offset: const Offset(0, 6),
              ),
            ],
          ),
          child: const Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(Icons.edit_outlined, color: Color(0xFF040607), size: 17),
              SizedBox(width: 8),
              Text(
                'New chat',
                style: TextStyle(
                  color: Color(0xFF040607),
                  fontSize: 14,
                  fontWeight: FontWeight.w600,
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

class _DrawerMenuItem extends StatefulWidget {
  final IconData icon;
  final String label;
  final VoidCallback onTap;

  const _DrawerMenuItem({
    required this.icon,
    required this.label,
    required this.onTap,
  });

  @override
  State<_DrawerMenuItem> createState() => _DrawerMenuItemState();
}

class _DrawerMenuItemState extends State<_DrawerMenuItem> {
  bool _hovering = false;

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTapDown: (_) => setState(() => _hovering = true),
      onTapUp: (_) {
        setState(() => _hovering = false);
        widget.onTap();
      },
      onTapCancel: () => setState(() => _hovering = false),
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 200),
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 13),
        decoration: BoxDecoration(
          color: _hovering
              ? const Color(0xFFE9EDF1).withValues(alpha: 0.06)
              : Colors.transparent,
          borderRadius: BorderRadius.circular(14),
        ),
        child: Row(
          children: [
            Icon(widget.icon, color: const Color(0xFF8A95A3), size: 21),
            const SizedBox(width: 14),
            Text(
              widget.label,
              style: const TextStyle(
                color: Color(0xFFAAB6C3),
                fontSize: 15,
                fontWeight: FontWeight.w500,
                fontFamily: 'Poppins',
              ),
            ),
          ],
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
    required this.onTap,
  }) : isPrimary = false;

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
                    ? Color(0xFF040607)
                    : const Color(0xFFB5C2CF),
                size: 16,
              ),
              const SizedBox(width: 8),
              Text(
                widget.label,
                style: TextStyle(
                  color: widget.isPrimary
                      ? Color(0xFF040607)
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
