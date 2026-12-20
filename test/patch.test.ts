import { describe, expect, it } from 'vitest';
import { around } from '../src/patch';

class Greeter {
  greet(name: string): string {
    return `hi ${name}`;
  }
}

describe('around', () => {
  it('wraps a method and puts it back', () => {
    const proto = Greeter.prototype;
    const original = proto.greet;
    const undo = around(
      proto,
      'greet',
      (next) =>
        function (this: Greeter, name: string) {
          return `${next.call(this, name)}!`;
        },
    );
    expect(new Greeter().greet('a')).toBe('hi a!');
    undo();
    expect(proto.greet).toBe(original);
    expect(new Greeter().greet('a')).toBe('hi a');
  });

  it('keeps a later wrapper working when an earlier one is removed', () => {
    const target = { f: (x: number) => x };
    const undoFirst = around(target, 'f', (next) => (x: number) => next(x) + 1);
    const undoSecond = around(target, 'f', (next) => (x: number) => next(x) * 10);
    expect(target.f(1)).toBe(20);
    undoFirst();
    expect(target.f(1)).toBe(10);
    undoSecond();
    expect(target.f(1)).toBe(1);
  });
});
