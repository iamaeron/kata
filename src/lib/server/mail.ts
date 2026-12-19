import nodemailer from 'nodemailer';

export async function sendAuthMail(to: string, subject: string, url: string) {
	if (!process.env.SMTP_URL || !process.env.MAIL_FROM) {
		if (process.env.NODE_ENV === 'production') throw new Error('Mail delivery is not configured');
		console.info(`[Kata development mail] ${subject}: ${url}`);
		return;
	}
	const transport = nodemailer.createTransport(process.env.SMTP_URL);
	await transport.sendMail({
		from: process.env.MAIL_FROM,
		to,
		subject,
		text: `${subject}\n\n${url}\n\nIf you did not request this, ignore this email.`
	});
}
