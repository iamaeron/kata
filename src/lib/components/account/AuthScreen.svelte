<script lang="ts">
	import { page } from '$app/state';
	import { goto, invalidateAll } from '$app/navigation';
	import { authClient } from '@/auth-client';
	import Brand from './Brand.svelte';
	import './account.css';

	type Mode = 'login' | 'signup' | 'forgot' | 'reset' | 'verify';
	let { mode }: { mode: Mode } = $props();
	let name = $state('');
	let email = $state('');
	let password = $state('');
	let confirmation = $state('');
	let visible = $state(false);
	let busy = $state(false);
	let error = $state('');
	let notice = $state('');
	let sent = $state(false);
	let resendAt = $state(0);
	let cooldown = $state(false);
	let timer: ReturnType<typeof setTimeout> | undefined;
	import { onDestroy } from 'svelte';
	onDestroy(() => clearTimeout(timer));
	const heading = $derived(
		{
			login: 'Welcome back.',
			signup: 'Make room for your ideas.',
			forgot: 'Forgot your password?',
			reset: 'A fresh start.',
			verify: 'Check your inbox.'
		}[mode]
	);
	const description = $derived(
		{
			login: 'Your icons, right where you left them.',
			signup: 'Create an account to give your icons a home.',
			forgot: 'We’ll send you a link to get back in.',
			reset: 'Choose a new password for your account.',
			verify: 'Verify your email to start creating private projects.'
		}[mode]
	);
	const invalidReset = $derived(
		mode === 'reset' && (!page.url.searchParams.get('token') || page.url.searchParams.has('error'))
	);

	async function finish() {
		await invalidateAll();
		await goto('/dashboard');
	}
	async function submit(event: SubmitEvent) {
		event.preventDefault();
		if (busy) return;
		busy = true;
		error = '';
		notice = '';
		try {
			if (mode === 'signup') {
				const result = await authClient.signUp.email({
					name: name.trim(),
					email: email.trim(),
					password,
					callbackURL: '/dashboard'
				});
				if (result.error)
					throw new Error(
						result.error.message || 'Could not create your account. Please try again.'
					);
				password = '';
				await goto('/verify-email');
			} else if (mode === 'login') {
				const result = await authClient.signIn.email({ email: email.trim(), password });
				if (result.error) {
					if (result.error.code === 'EMAIL_NOT_VERIFIED') {
						await goto('/verify-email');
						return;
					}
					throw new Error('Could not sign in. Check your email and password and try again.');
				}
				password = '';
				await finish();
			} else if (mode === 'forgot') {
				const result = await authClient.requestPasswordReset({
					email: email.trim(),
					redirectTo: '/reset-password'
				});
				if (result.error) throw new Error('Could not send a reset link. Please try again shortly.');
				sent = true;
			} else if (mode === 'reset') {
				if (password !== confirmation) throw new Error('Your passwords don’t match.');
				const result = await authClient.resetPassword({
					newPassword: password,
					token: page.url.searchParams.get('token')!
				});
				if (result.error)
					throw new Error('This reset link could not be used. Please request a new one.');
				password = '';
				confirmation = '';
				sent = true;
			} else {
				if (Date.now() < resendAt) return;
				const result = await authClient.sendVerificationEmail({
					email: email.trim(),
					callbackURL: '/dashboard'
				});
				if (result.error)
					throw new Error('Could not send a verification email. Please try again shortly.');
				notice = 'If this address needs verification, a new link is on its way.';
				resendAt = Date.now() + 60_000;
				cooldown = true;
				timer = setTimeout(() => {
					cooldown = false;
				}, 60_000);
			}
		} catch (e) {
			error = e instanceof Error ? e.message : 'Something went wrong. Please try again.';
		} finally {
			busy = false;
		}
	}
	async function github() {
		busy = true;
		error = '';
		try {
			const result = await authClient.signIn.social({
				provider: 'github',
				callbackURL: '/dashboard',
				errorCallbackURL: '/login?error=oauth'
			});
			if (result.error) throw new Error('Could not connect to GitHub. Please try again.');
		} catch (e) {
			error = e instanceof Error ? e.message : 'Could not connect to GitHub.';
			busy = false;
		}
	}
</script>

<svelte:head><title>{heading} — Kata</title><meta name="robots" content="noindex" /></svelte:head>
<div class="account-screen auth-screen">
	<header class="account-header">
		<Brand /><a class="quiet-link" href="/">Continue in editor <span aria-hidden="true">↗</span></a>
	</header>
	<main class="auth-main">
		<section class="auth-story" aria-label="About Kata">
			<p class="eyebrow"><span class="status-dot"></span> A little space for great icons</p>
			<h1>Small details.<br /><span>Endless possibilities.</span></h1>
			<p class="story-copy">Draw, refine, and collect.<br />A home for every icon you imagine.</p>
			<div class="story-art" aria-hidden="true">
				<div class="art-grid"></div>
				<svg class="art-shape art-star" viewBox="0 0 100 100" fill="none">
					<path
						d="m50 8 10 29 31 1-25 19 8 30-24-18-25 18 9-30L9 38l31-1Z"
						stroke="currentColor"
						stroke-width="5"
						stroke-linejoin="round"
					/>
				</svg>
				<svg class="art-shape art-circle" viewBox="0 0 100 100" fill="none">
					<circle cx="50" cy="50" r="32" stroke="currentColor" stroke-width="6" /><path
						d="M50 32v36M32 50h36"
						stroke="currentColor"
						stroke-width="6"
						stroke-linecap="round"
					/>
				</svg>
				<svg class="art-shape art-home" viewBox="0 0 100 100" fill="none">
					<path
						d="M19 46 50 19l31 27v34H59V59H41v21H19Z"
						stroke="currentColor"
						stroke-width="5"
						stroke-linejoin="round"
					/>
				</svg>
				<span class="art-label">Made of possibilities.</span>
			</div>
			<span class="story-foot">YOUR NEXT ICON STARTS HERE</span>
		</section>
		<section class="auth-form-section" aria-labelledby="auth-heading">
			<div class="auth-form-wrap">
				<p class="eyebrow">{mode === 'signup' ? 'Start something good' : 'Your creative space'}</p>
				<h2 id="auth-heading">{heading}</h2>
				<p class="form-description">{description}</p>
				{#if !page.data.authAvailable}
					<p class="feedback error" role="alert">
						Accounts aren’t configured on this instance yet. You can keep creating in the local
						editor.
					</p>
				{:else if invalidReset}
					<p class="feedback error" role="alert">This reset link is missing or expired.</p>
					<a class="account-primary button-link" href="/forgot-password">Request a new link</a>
				{:else if sent}
					<div class="success-mark" aria-hidden="true">✓</div>
					<p class="feedback" role="status">
						{mode === 'forgot'
							? 'If an account exists for that email, you’ll receive a password reset link shortly.'
							: 'Your password has been updated. You can sign in with it now.'}
					</p>
					<a class="account-primary button-link" href="/login">Back to log in</a>
				{:else}
					{#if mode === 'login' || mode === 'signup'}
						{#if page.data.githubAvailable}
							<button
								class="account-secondary github-button"
								type="button"
								disabled={busy}
								onclick={github}
							>
								<svg
									width="19"
									height="19"
									viewBox="0 0 24 24"
									fill="currentColor"
									aria-hidden="true"
								>
									<path
										d="M12 2a10 10 0 0 0-3.16 19.49c.5.09.68-.22.68-.48v-1.86c-2.78.6-3.37-1.18-3.37-1.18-.45-1.16-1.11-1.47-1.11-1.47-.91-.62.07-.61.07-.61 1 .07 1.53 1.03 1.53 1.03.89 1.52 2.34 1.08 2.91.83.09-.65.35-1.08.64-1.33-2.22-.25-4.55-1.11-4.55-4.94 0-1.09.39-1.98 1.03-2.68-.1-.26-.45-1.27.1-2.65 0 0 .84-.27 2.75 1.02A9.6 9.6 0 0 1 12 6.83a9.6 9.6 0 0 1 2.5.34c1.91-1.29 2.75-1.02 2.75-1.02.55 1.38.2 2.39.1 2.65.64.7 1.03 1.59 1.03 2.68 0 3.84-2.34 4.69-4.57 4.94.36.31.68.92.68 1.85v2.74c0 .27.18.58.69.48A10 10 0 0 0 12 2Z"
									/>
								</svg>Continue with GitHub
							</button>
							<div class="form-divider"><span>or continue with email</span></div>
						{/if}
					{/if}
					{#if mode === 'verify'}<div class="mail-mark" aria-hidden="true">↗</div>
						<p class="verification-copy">
							Follow the link in your email, then return to your projects. Didn’t receive it? Check
							your spam folder or resend it below.
						</p>{/if}
					<form onsubmit={submit}>
						{#if mode === 'signup'}<label class="account-field">
								Name<input
									name="name"
									autocomplete="name"
									required
									maxlength="100"
									placeholder="Your name"
									bind:value={name}
									disabled={busy}
								/>
							</label>{/if}
						{#if mode !== 'reset'}<label class="account-field">
								Email<input
									name="email"
									type="email"
									autocomplete="email"
									required
									maxlength="254"
									placeholder="you@example.com"
									bind:value={email}
									disabled={busy}
								/>
							</label>{/if}
						{#if mode === 'login' || mode === 'signup' || mode === 'reset'}
							<label class="account-field">
								<span class="field-label">
									Password {#if mode === 'login'}<a href="/forgot-password">
											Forgot password?
										</a>{/if}
								</span><span class="password-field">
									<input
										name="password"
										aria-label="Password"
										type={visible ? 'text' : 'password'}
										autocomplete={mode === 'login' ? 'current-password' : 'new-password'}
										required
										minlength={mode === 'login' ? undefined : 8}
										maxlength="128"
										placeholder={mode === 'login' ? 'Your password' : 'At least 8 characters'}
										bind:value={password}
										disabled={busy}
									/><button
										type="button"
										aria-label={visible ? 'Hide password' : 'Show password'}
										aria-pressed={visible}
										onclick={() => (visible = !visible)}
									>
										{visible ? 'Hide' : 'Show'}
									</button>
								</span>
							</label>
						{/if}
						{#if mode === 'reset'}<label class="account-field">
								Confirm password<input
									name="confirmation"
									type={visible ? 'text' : 'password'}
									autocomplete="new-password"
									required
									minlength="8"
									maxlength="128"
									bind:value={confirmation}
									disabled={busy}
								/>
							</label>{/if}
						{#if error || page.url.searchParams.has('error')}<p class="feedback error" role="alert">
								{error ||
									'That sign-in or verification link could not be completed. Please try again.'}
							</p>{/if}
						{#if notice}<p class="feedback" role="status">{notice}</p>{/if}
						<button class="account-primary" type="submit" disabled={busy || cooldown}>
							{busy
								? 'One moment…'
								: cooldown
									? 'Email sent — try again in a minute'
									: {
											login: 'Log in',
											signup: 'Create account',
											forgot: 'Send reset link',
											reset: 'Update password',
											verify: 'Resend verification email'
										}[mode]}<span aria-hidden="true">→</span>
						</button>
					</form>
				{/if}
				<p class="auth-switch">
					{#if mode === 'login'}New here? <a href="/signup">
							Create an account
						</a>{:else if mode === 'signup'}Already have an account? <a href="/login">
							Log in
						</a>{:else}<a href="/login">← Back to log in</a>{/if}
				</p>
				{#if page.data.developmentMail && (mode === 'verify' || (mode === 'forgot' && sent))}
					<p class="feedback" role="status">
						Development mode: email links appear in the terminal running Kata.
					</p>
				{/if}
				<p class="auth-local-note">Just exploring? <a href="/">The editor is always open.</a></p>
			</div>
		</section>
	</main>
	<footer class="account-footer">
		<span>A little craft. A lot of possibility.</span><span>Kata · Icon workspace</span>
	</footer>
</div>
