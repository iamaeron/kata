/** Evaluate arithmetic only. A leading operator applies to the existing value.
 * Use "= -3" to enter an absolute negative number.
 */
export function evaluateExpression(text: string, current: number): number | null {
	let source = text.trim().replace(/×/g, '*').replace(/÷/g, '/');
	if (!source || source.length > 256) return null;
	if (source.startsWith('=')) source = source.slice(1);
	else if (/^[+*/-]/.test(source)) {
		if (!Number.isFinite(current)) return null;
		source = '(' + current + ')' + source;
	}
	const tokens = source.match(/(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?|[()+*/-]/g) ?? [];
	if (tokens.join('') !== source.replace(/\s/g, '')) return null;
	let pos = 0;
	function primary(): number {
		const t = tokens[pos++];
		if (t === '+' || t === '-') return (t === '-' ? -1 : 1) * primary();
		if (t === '(') {
			const v = sum();
			if (tokens[pos++] !== ')') throw new Error('Missing parenthesis');
			return v;
		}
		if (!t || !/^[\d.]/.test(t)) throw new Error('Expected number');
		return Number(t);
	}
	function product(): number {
		let v = primary();
		while (tokens[pos] === '*' || tokens[pos] === '/') {
			const op = tokens[pos++];
			const rhs = primary();
			v = op === '*' ? v * rhs : v / rhs;
		}
		return v;
	}
	function sum(): number {
		let v = product();
		while (tokens[pos] === '+' || tokens[pos] === '-') {
			const op = tokens[pos++];
			const rhs = product();
			v = op === '+' ? v + rhs : v - rhs;
		}
		return v;
	}
	try {
		const value = sum();
		return pos === tokens.length && Number.isFinite(value) ? +value.toFixed(8) : null;
	} catch {
		return null;
	}
}

/** Commit on blur or Enter and restore the existing value for invalid input. */
export function commitExpression(
	field: HTMLInputElement,
	current: number,
	apply: (value: number) => void
) {
	const result = evaluateExpression(field.value, current);
	if (result === null) {
		field.value = Number.isFinite(current) ? String(current) : '';
		return;
	}
	apply(result);
	field.value = String(result);
}

export function expressionKeys(event: KeyboardEvent) {
	if (event.key === 'Enter') {
		event.preventDefault();
		(event.currentTarget as HTMLInputElement).blur();
	}
}
