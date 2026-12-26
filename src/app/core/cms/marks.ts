/**
 * Invisible marks that say which phrase a piece of text is.
 *
 * In edit mode the I18nService ends every phrase with a few characters that
 * have no width: a start sign, then the phrase's number in fourteen bits.
 * They survive wherever text goes (interpolation, HTML, placeholders), so the
 * editor reads them back from the finished page. Visitors never get them.
 */
const START = '\u2063';
const ZERO = '\u200c';
const ONE = '\u200d';
const BITS = 14;
const MARK = new RegExp(`${START}([${ZERO}${ONE}]{${BITS}})`, 'g');

export class Marks {
  private readonly keys: string[] = [];
  private readonly numbers = new Map<string, number>();

  readonly mark = (key: string): string => {
    let n = this.numbers.get(key);
    if (n === undefined) {
      n = this.keys.push(key) - 1;
      this.numbers.set(key, n);
    }
    return START + n.toString(2).padStart(BITS, '0').replace(/0/g, ZERO).replace(/1/g, ONE);
  };

  /** The keys of every phrase in a text, in order. */
  read(text: string | null): string[] {
    if (!text?.includes(START)) return [];
    return [...text.matchAll(MARK)]
      .map((m) => this.keys[parseInt([...m[1]].map((c) => (c === ONE ? '1' : '0')).join(''), 2)])
      .filter((k) => k !== undefined);
  }
}

export const unmark = (text: string): string => text.replace(MARK, '');
