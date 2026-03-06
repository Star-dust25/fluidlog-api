import { useRef, useState } from 'react';

export function useFormValidation() {
  const [, forceUpdate] = useState(0);
  const errorsRef = useRef<{ [key: string]: string }>({});

  const setFieldError = (field: string, message: string) => {
    errorsRef.current[field] = message;
    forceUpdate(n => n + 1);
  };

  const clearFieldError = (field: string) => {
    delete errorsRef.current[field];
    // Sin setState → sin re-render → el input no pierde el foco
  };

  const clearAllErrors = () => {
    errorsRef.current = {};
  };

  const getError = (field: string) => errorsRef.current[field];
  const hasError = (field: string) => !!errorsRef.current[field];

  return { setFieldError, clearFieldError, clearAllErrors, getError, hasError };
}