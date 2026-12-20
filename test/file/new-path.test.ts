import { describe, expect, it } from 'vitest';
import { newFilePath, newNotebookPath, notebookName } from '../../src/file/new-path';

describe('newNotebookPath', () => {
  it('puts Untitled.devella.md in the folder, or at the root', () => {
    expect(newNotebookPath('Notes', 'Untitled', () => false)).toBe('Notes/Untitled.devella.md');
    expect(newNotebookPath('/', 'Untitled', () => false)).toBe('Untitled.devella.md');
    expect(newNotebookPath('', 'Untitled', () => false)).toBe('Untitled.devella.md');
  });

  it('numbers the name when it is taken', () => {
    const taken = new Set(['A/Untitled.devella.md', 'A/Untitled 1.devella.md']);
    expect(newNotebookPath('A', 'Untitled', (path) => taken.has(path))).toBe(
      'A/Untitled 2.devella.md',
    );
  });
});

describe('notebookName', () => {
  it('drops .devella.md, or .md for other notes', () => {
    expect(notebookName('Trip.devella.md')).toBe('Trip');
    expect(notebookName('Plain.md')).toBe('Plain');
  });
});

describe('newFilePath', () => {
  it('numbers any extension', () => {
    const taken = new Set(['A/Trip.devella']);
    expect(newFilePath('A', 'Trip', '.devella', (path) => taken.has(path))).toBe(
      'A/Trip 1.devella',
    );
  });
});
