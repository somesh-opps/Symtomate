class UserSession {
  final String userId;
  final String name;
  final String email;
  final String? profileImage;

  UserSession({
    required this.userId,
    required this.name,
    required this.email,
    this.profileImage,
  });

  factory UserSession.fromJson(Map<String, dynamic> json) {
    return UserSession(
      userId: json['user_id'] ?? '',
      name: json['name'] ?? '',
      email: json['email'] ?? '',
      profileImage: json['profile_image'],
    );
  }
}

class UserSessionManager {
  static final UserSessionManager _instance = UserSessionManager._internal();
  UserSession? _currentUser;

  factory UserSessionManager() {
    return _instance;
  }

  UserSessionManager._internal();

  UserSession? get currentUser => _currentUser;
  bool get isLoggedIn => _currentUser != null;

  void setUser(UserSession user) {
    _currentUser = user;
  }

  void logout() {
    _currentUser = null;
  }
}
