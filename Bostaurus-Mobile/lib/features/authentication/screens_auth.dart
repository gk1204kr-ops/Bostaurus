import 'package:bostaurus_mobile/app.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import 'auth.dart';

final _emailPattern = RegExp(r'^[^@\s]+@[^@\s]+\.[^@\s]+$');

class StartupScreen extends ConsumerWidget {
  const StartupScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final auth = ref.watch(authControllerProvider);
    return Scaffold(
      body: ListenableBuilder(
        listenable: auth,
        builder: (context, child) => auth.status == AuthStatus.offline
            ? StateMessage(
                icon: Icons.wifi_off_outlined,
                title: 'Could not reconnect',
                message:
                    auth.errorMessage ??
                    'Your saved session is still on this device.',
                action: 'Try again',
                onAction: auth.restore,
              )
            : const Center(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    BostaurusLogo(size: 170),
                    SizedBox(height: 20),
                    Text(
                      'Bostaurus Lab',
                      style: TextStyle(
                        fontSize: 25,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                    SizedBox(height: 30),
                    CircularProgressIndicator(),
                  ],
                ),
              ),
      ),
    );
  }
}

class LoginScreen extends ConsumerStatefulWidget {
  const LoginScreen({super.key});
  @override
  ConsumerState<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends ConsumerState<LoginScreen> {
  final _form = GlobalKey<FormState>();
  final _email = TextEditingController();
  final _password = TextEditingController();
  bool _obscure = true;
  AccountKind _accountKind = AccountKind.customer;

  @override
  void initState() {
    super.initState();
    _email.text = ref.read(authControllerProvider).pendingEmail ?? '';
  }

  @override
  void dispose() {
    _email.dispose();
    _password.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (!_form.currentState!.validate()) return;
    try {
      await ref
          .read(authControllerProvider)
          .login(
            _email.text.trim().toLowerCase(),
            _password.text,
            accountKind: _accountKind,
          );
    } catch (error) {
      if (mounted) showError(context, error);
    }
  }

  @override
  Widget build(BuildContext context) {
    final auth = ref.watch(authControllerProvider);
    return Scaffold(
      body: SafeArea(
        child: PageFrame(
          child: Center(
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 460),
              child: SingleChildScrollView(
                child: Form(
                  key: _form,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      const Center(child: BostaurusLogo(size: 152)),
                      const SizedBox(height: 20),
                      SegmentedButton<AccountKind>(
                        segments: const [
                          ButtonSegment(
                            value: AccountKind.customer,
                            icon: Icon(Icons.person_outline),
                            label: Text('Customer'),
                          ),
                          ButtonSegment(
                            value: AccountKind.staff,
                            icon: Icon(Icons.badge_outlined),
                            label: Text('Unified staff'),
                          ),
                        ],
                        selected: {_accountKind},
                        onSelectionChanged: auth.busy
                            ? null
                            : (selection) => setState(() {
                                _accountKind = selection.single;
                                _password.clear();
                                _form.currentState?.reset();
                              }),
                      ),
                      const SizedBox(height: 18),
                      Container(
                        padding: const EdgeInsets.all(18),
                        decoration: BoxDecoration(
                          gradient: const LinearGradient(
                            colors: [Color(0xFF083B75), Color(0xFF09A6D7)],
                          ),
                          borderRadius: BorderRadius.circular(20),
                        ),
                        child: Row(
                          children: [
                            const CircleAvatar(
                              backgroundColor: Colors.white,
                              child: Icon(Icons.science_outlined),
                            ),
                            const SizedBox(width: 14),
                            Expanded(
                              child: Text(
                                _accountKind == AccountKind.customer
                                    ? 'Customer access\nBook tests · Track samples · View reports'
                                    : 'Unified staff access\nLab Assistant · Admin · Super Admin',
                                style: const TextStyle(
                                  color: Colors.white,
                                  fontWeight: FontWeight.w700,
                                ),
                              ),
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(height: 24),
                      Text(
                        _accountKind == AccountKind.customer
                            ? 'Welcome back, customer'
                            : 'Welcome back, staff',
                        style: Theme.of(context).textTheme.headlineMedium,
                      ),
                      const SizedBox(height: 6),
                      const Text(
                        'Use the email assigned to your Bostaurus account.',
                      ),
                      const SizedBox(height: 22),
                      TextFormField(
                        controller: _email,
                        maxLength: 254,
                        keyboardType: TextInputType.emailAddress,
                        autofillHints: const [AutofillHints.email],
                        textInputAction: TextInputAction.next,
                        decoration: const InputDecoration(
                          labelText: 'Email address',
                          prefixIcon: Icon(Icons.email_outlined),
                        ),
                        validator: (value) {
                          final trimmed = (value ?? '').trim();
                          return trimmed.length <= 254 &&
                                  _emailPattern.hasMatch(trimmed)
                              ? null
                              : 'Enter a valid email address.';
                        },
                      ),
                      const SizedBox(height: 14),
                      TextFormField(
                        controller: _password,
                        obscureText: _obscure,
                        autofillHints: const [AutofillHints.password],
                        onFieldSubmitted: (_) => _submit(),
                        decoration: InputDecoration(
                          labelText: 'Password',
                          prefixIcon: const Icon(Icons.lock_outline),
                          suffixIcon: IconButton(
                            onPressed: () =>
                                setState(() => _obscure = !_obscure),
                            icon: Icon(
                              _obscure
                                  ? Icons.visibility_outlined
                                  : Icons.visibility_off_outlined,
                            ),
                          ),
                        ),
                        validator: (value) => (value ?? '').isEmpty
                            ? 'Enter your password.'
                            : null,
                      ),
                      if (_accountKind == AccountKind.customer)
                        Align(
                          alignment: Alignment.centerRight,
                          child: TextButton(
                            onPressed: auth.busy
                                ? null
                                : () => context.push('/forgot-password'),
                            child: const Text('Forgot password?'),
                          ),
                        ),
                      FilledButton(
                        onPressed: auth.busy ? null : _submit,
                        child: Text(auth.busy ? 'Signing in…' : 'Sign in'),
                      ),
                      const SizedBox(height: 12),
                      if (_accountKind == AccountKind.customer)
                        OutlinedButton(
                          onPressed: auth.busy
                              ? null
                              : () => context.push('/register'),
                          child: const Text('Create customer account'),
                        ),
                      if (_accountKind == AccountKind.customer)
                        TextButton(
                          onPressed: auth.busy
                              ? null
                              : () {
                                  final email = _email.text
                                      .trim()
                                      .toLowerCase();
                                  if (_emailPattern.hasMatch(email)) {
                                    ref
                                            .read(authControllerProvider)
                                            .pendingEmail =
                                        email;
                                  }
                                  context.push('/verify-email');
                                },
                          child: const Text('Verify customer email'),
                        ),
                      const SizedBox(height: 18),
                      Text(
                        _accountKind == AccountKind.staff
                            ? 'Staff accounts and passwords are managed by an administrator.'
                            : 'New here? Create your customer account to book tests and view your reports.',
                        textAlign: TextAlign.center,
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class RegisterScreen extends ConsumerStatefulWidget {
  const RegisterScreen({super.key});
  @override
  ConsumerState<RegisterScreen> createState() => _RegisterScreenState();
}

class _RegisterScreenState extends ConsumerState<RegisterScreen> {
  final _form = GlobalKey<FormState>();
  final _name = TextEditingController();
  final _email = TextEditingController();
  final _password = TextEditingController();
  final _confirmation = TextEditingController();
  bool _obscure = true;

  @override
  void dispose() {
    _name.dispose();
    _email.dispose();
    _password.dispose();
    _confirmation.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (!_form.currentState!.validate()) return;
    try {
      await ref
          .read(authControllerProvider)
          .register(
            CustomerRegistration(
              fullName: _name.text.trim(),
              email: _email.text.trim().toLowerCase(),
              password: _password.text,
            ),
          );
      _password.clear();
      _confirmation.clear();
      if (mounted) context.go('/verify-email');
    } catch (error) {
      if (mounted) showError(context, error);
    }
  }

  @override
  Widget build(BuildContext context) {
    final auth = ref.watch(authControllerProvider);
    return Scaffold(
      appBar: AppBar(title: const Text('Create customer account')),
      body: PageFrame(
        child: Form(
          key: _form,
          child: ListView(
            children: [
              const BostaurusLogo(size: 120),
              const SizedBox(height: 20),
              Text(
                'Join Bostaurus Lab',
                style: Theme.of(context).textTheme.headlineMedium,
              ),
              const Text(
                'Customer accounts require email verification. Staff accounts can only be created in Staff & Access.',
              ),
              const SizedBox(height: 22),
              TextFormField(
                controller: _name,
                maxLength: 160,
                autofillHints: const [AutofillHints.name],
                decoration: const InputDecoration(
                  labelText: 'Full name',
                  prefixIcon: Icon(Icons.person_outline),
                ),
                validator: (value) => (value ?? '').trim().length < 2
                    ? 'Enter your full name (at least 2 characters).'
                    : null,
              ),
              const SizedBox(height: 14),
              TextFormField(
                controller: _email,
                maxLength: 254,
                autofillHints: const [AutofillHints.email],
                keyboardType: TextInputType.emailAddress,
                decoration: const InputDecoration(
                  labelText: 'Email address',
                  prefixIcon: Icon(Icons.email_outlined),
                ),
                validator: (value) {
                  final trimmed = (value ?? '').trim();
                  return trimmed.length <= 254 && _emailPattern.hasMatch(trimmed)
                      ? null
                      : 'Enter a valid email address.';
                },
              ),
              const SizedBox(height: 14),
              TextFormField(
                controller: _password,
                obscureText: _obscure,
                decoration: InputDecoration(
                  labelText: 'Password',
                  helperText: 'At least 12 characters.',
                  prefixIcon: const Icon(Icons.lock_outline),
                  suffixIcon: IconButton(
                    onPressed: () => setState(() => _obscure = !_obscure),
                    icon: Icon(
                      _obscure
                          ? Icons.visibility_outlined
                          : Icons.visibility_off_outlined,
                    ),
                  ),
                ),
                validator: (value) => customerPasswordError(value ?? ''),
              ),
              const SizedBox(height: 14),
              TextFormField(
                controller: _confirmation,
                obscureText: _obscure,
                decoration: const InputDecoration(
                  labelText: 'Confirm password',
                  prefixIcon: Icon(Icons.lock_outline),
                ),
                validator: (value) =>
                    value == _password.text ? null : 'Passwords do not match.',
              ),
              const SizedBox(height: 24),
              FilledButton(
                onPressed: auth.busy ? null : _submit,
                child: Text(
                  auth.busy ? 'Creating account…' : 'Create customer account',
                ),
              ),
              TextButton(
                onPressed: auth.busy ? null : () => context.go('/login'),
                child: const Text('Already registered? Sign in'),
              ),
              TextButton(
                onPressed: auth.busy
                    ? null
                    : () {
                        if (!_emailPattern.hasMatch(_email.text.trim())) {
                          showError(
                            context,
                            'Enter your registered email address first.',
                          );
                          return;
                        }
                        ref.read(authControllerProvider).pendingEmail = _email
                            .text
                            .trim()
                            .toLowerCase();
                        context.go('/verify-email');
                      },
                child: const Text('Resend a verification code'),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class VerifyEmailScreen extends ConsumerStatefulWidget {
  const VerifyEmailScreen({this.token, super.key});
  final String? token;
  @override
  ConsumerState<VerifyEmailScreen> createState() => _VerifyEmailScreenState();
}

class _VerifyEmailScreenState extends ConsumerState<VerifyEmailScreen> {
  bool _completed = false;
  Object? _error;

  @override
  void initState() {
    super.initState();
    if (widget.token != null && widget.token!.isNotEmpty) {
      WidgetsBinding.instance.addPostFrameCallback((_) => _verify());
    }
  }

  Future<void> _verify() async {
    try {
      await ref.read(authControllerProvider).verifyEmail(widget.token!);
      if (mounted) setState(() => _completed = true);
    } catch (error) {
      if (mounted) setState(() => _error = error);
    }
  }

  @override
  Widget build(BuildContext context) {
    final auth = ref.watch(authControllerProvider);
    return Scaffold(
      appBar: AppBar(title: const Text('Verify customer email')),
      body: PageFrame(
        child: Center(
          child: StateMessage(
            icon: _completed
                ? Icons.verified_outlined
                : Icons.mark_email_read_outlined,
            title: _completed
                ? 'Email verified'
                : widget.token == null
                ? 'Check your email'
                : _error == null
                ? 'Verifying email…'
                : 'Link could not be verified',
            message: _completed
                ? 'Your customer account is ready. Sign in with your email and password.'
                : widget.token == null
                ? 'We sent a verification link to ${auth.pendingEmail ?? 'your email address'}.'
                : _error == null
                ? 'Please wait while we confirm your link.'
                : 'The link is invalid or expired. Request a new one.',
            action: _completed
                ? 'Go to sign in'
                : widget.token == null
                ? 'Resend verification email'
                : null,
            onAction: _completed
                ? () => context.go('/login')
                : widget.token == null
                ? auth.resendVerification
                : null,
          ),
        ),
      ),
    );
  }
}

class ForgotPasswordScreen extends ConsumerStatefulWidget {
  const ForgotPasswordScreen({super.key});
  @override
  ConsumerState<ForgotPasswordScreen> createState() =>
      _ForgotPasswordScreenState();
}

class _ForgotPasswordScreenState extends ConsumerState<ForgotPasswordScreen> {
  final _form = GlobalKey<FormState>();
  final _email = TextEditingController();
  @override
  void dispose() {
    _email.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (!_form.currentState!.validate()) return;
    try {
      await ref
          .read(authControllerProvider)
          .requestPasswordReset(_email.text.trim().toLowerCase());
      if (mounted) context.go('/reset-password');
    } catch (error) {
      if (mounted) showError(context, error);
    }
  }

  @override
  Widget build(BuildContext context) {
    final auth = ref.watch(authControllerProvider);
    return Scaffold(
      appBar: AppBar(title: const Text('Customer password recovery')),
      body: PageFrame(
        child: Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 460),
            child: Form(
              key: _form,
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Text(
                    'Reset your password',
                    style: Theme.of(context).textTheme.headlineMedium,
                  ),
                  const SizedBox(height: 8),
                  const Text(
                    'This recovery flow is available only for customer accounts.',
                  ),
                  const SizedBox(height: 20),
                  TextFormField(
                    controller: _email,
                    maxLength: 254,
                    keyboardType: TextInputType.emailAddress,
                    autofillHints: const [AutofillHints.email],
                    decoration: const InputDecoration(
                      labelText: 'Customer email',
                      prefixIcon: Icon(Icons.email_outlined),
                    ),
                    validator: (value) {
                      final trimmed = (value ?? '').trim();
                      return trimmed.length <= 254 &&
                              _emailPattern.hasMatch(trimmed)
                          ? null
                          : 'Enter a valid customer email address.';
                    },
                  ),
                  const SizedBox(height: 20),
                  FilledButton(
                    onPressed: auth.busy ? null : _submit,
                    child: Text(auth.busy ? 'Sending…' : 'Send reset code'),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class ResetPasswordScreen extends ConsumerStatefulWidget {
  const ResetPasswordScreen({required this.token, super.key});
  final String token;
  @override
  ConsumerState<ResetPasswordScreen> createState() =>
      _ResetPasswordScreenState();
}

class _ResetPasswordScreenState extends ConsumerState<ResetPasswordScreen> {
  final _form = GlobalKey<FormState>();
  final _password = TextEditingController();
  final _confirm = TextEditingController();
  bool _obscure = true;
  bool _done = false;
  @override
  void dispose() {
    _password.dispose();
    _confirm.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (!_form.currentState!.validate()) return;
    try {
      await ref
          .read(authControllerProvider)
          .resetPassword(widget.token, _password.text);
      _password.clear();
      _confirm.clear();
      if (mounted) setState(() => _done = true);
    } catch (error) {
      if (mounted) showError(context, error);
    }
  }

  @override
  Widget build(BuildContext context) {
    final auth = ref.watch(authControllerProvider);
    return Scaffold(
      appBar: AppBar(title: const Text('Set customer password')),
      body: PageFrame(
        child: Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 460),
            child: _done
                ? StateMessage(
                    icon: Icons.lock_reset_outlined,
                    title: 'Password updated',
                    message: 'All previous app sessions were signed out.',
                    action: 'Sign in',
                    onAction: () => context.go('/login'),
                  )
                : Form(
                    key: _form,
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        Text(
                          'Choose a new password',
                          style: Theme.of(context).textTheme.headlineMedium,
                        ),
                        const SizedBox(height: 20),
                        TextFormField(
                          controller: _password,
                          obscureText: _obscure,
                          autofillHints: const [AutofillHints.newPassword],
                          decoration: InputDecoration(
                            labelText: 'New password',
                            helperText:
                                'At least 12 characters; at most 72 UTF-8 bytes.',
                            prefixIcon: const Icon(Icons.lock_outline),
                            suffixIcon: IconButton(
                              onPressed: () =>
                                  setState(() => _obscure = !_obscure),
                              icon: Icon(
                                _obscure
                                    ? Icons.visibility_outlined
                                    : Icons.visibility_off_outlined,
                              ),
                            ),
                          ),
                          validator: (value) =>
                              customerPasswordError(value ?? ''),
                        ),
                        const SizedBox(height: 14),
                        TextFormField(
                          controller: _confirm,
                          obscureText: _obscure,
                          autofillHints: const [AutofillHints.newPassword],
                          decoration: const InputDecoration(
                            labelText: 'Confirm new password',
                            prefixIcon: Icon(Icons.lock_outline),
                          ),
                          validator: (value) => value == _password.text
                              ? null
                              : 'Passwords do not match.',
                        ),
                        const SizedBox(height: 20),
                        FilledButton(
                          onPressed: auth.busy ? null : _submit,
                          child: Text(
                            auth.busy ? 'Updating…' : 'Update password',
                          ),
                        ),
                      ],
                    ),
                  ),
          ),
        ),
      ),
    );
  }
}
