'use client';

import { useRef } from 'react';

const LENGTH = 6;

interface VerificationCodeInputProps {
  value: string;
  onChange: (code: string) => void;
  disabled?: boolean;
}

export function VerificationCodeInput({ value, onChange, disabled }: VerificationCodeInputProps) {
  const inputsRef = useRef<Array<HTMLInputElement | null>>([]);

  function setDigit(index: number, character: string) {
    const next = `${value.slice(0, index)}${character}${value.slice(index + 1)}`;
    onChange(next);
    if (character && index < LENGTH - 1) {
      inputsRef.current[index + 1]?.focus();
    }
  }

  return (
    <div className="flex justify-center gap-2">
      {Array.from({ length: LENGTH }).map((_, index) => (
        <input
          key={index}
          id={`code-${index}`}
          ref={(element) => {
            inputsRef.current[index] = element;
          }}
          type="text"
          inputMode="numeric"
          autoComplete={index === 0 ? 'one-time-code' : 'off'}
          maxLength={1}
          disabled={disabled}
          value={value[index] ?? ''}
          onChange={(event) => {
            const character = event.target.value.replace(/\D/g, '').slice(-1);
            setDigit(index, character);
          }}
          onKeyDown={(event) => {
            if (event.key !== 'Backspace' || value[index] || index === 0) return;
            event.preventDefault();
            const next = `${value.slice(0, index - 1)}${value.slice(index)}`;
            onChange(next);
            inputsRef.current[index - 1]?.focus();
          }}
          onPaste={(event) => {
            const pasted = event.clipboardData.getData('text').replace(/\D/g, '').slice(0, LENGTH);
            if (!pasted) return;
            event.preventDefault();
            onChange(pasted);
            inputsRef.current[pasted.length]?.focus();
          }}
          className="border-input bg-background h-12 w-10 rounded-md border text-center text-lg font-semibold"
        />
      ))}
    </div>
  );
}
