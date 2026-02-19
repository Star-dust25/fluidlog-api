import { useState } from 'react';

interface ValidationErrors {
  [key: string]: string;
}

export function useFormValidation() {
  const [errors, setErrors] = useState<ValidationErrors>({});

  const setFieldError = (field: string, message: string) => {
    setErrors((prev) => ({ ...prev, [field]: message }));
  };

  const clearFieldError = (field: string) => {
    setErrors((prev) => {
      const newErrors = { ...prev };
      delete newErrors[field];
      return newErrors;
    });
  };

  const clearAllErrors = () => {
    setErrors({});
  };

  const hasError = (field: string): boolean => {
    return !!errors[field];
  };

  const getError = (field: string): string | undefined => {
    return errors[field];
  };

  return {
    errors,
    setFieldError,
    clearFieldError,
    clearAllErrors,
    hasError,
    getError,
  };
}
