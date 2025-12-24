import React from 'react';
import './Button.css';

export interface ButtonProps
  extends Omit<
    React.ButtonHTMLAttributes<HTMLButtonElement>,
    'type' | 'className'
  > {
  /** ボタンのバリエーション */
  variant: 'primary' | 'outline' | 'secondary';
  /** ボタンのサイズ - lgサイズはFigmaデザイン（208px × 58px）に対応 */
  size?: 'sm' | 'md' | 'lg';
  /** グラデーション効果を適用（primaryバリアントでのみ有効） */
  gradient?: boolean;
  /** 子要素 */
  children: React.ReactNode;
  /** 追加のCSSクラス */
  className?: string;
  /** ボタンのタイプ */
  type?: 'button' | 'submit' | 'reset';
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      variant,
      size = 'md',
      disabled = false,
      gradient = false,
      children,
      className = '',
      type = 'button',
      ...rest
    },
    ref
  ) => {
    const baseClass = 'btn';
    const variantClass = `btn--${variant}`;
    const sizeClass = `btn--${size}`;
    const gradientClass = gradient ? 'btn--gradient' : '';
    const disabledClass = disabled ? 'btn--disabled' : '';

    const buttonClasses = [
      baseClass,
      variantClass,
      sizeClass,
      gradientClass,
      disabledClass,
      className,
    ]
      .filter(Boolean)
      .join(' ');

    return (
      <button
        ref={ref}
        type={type}
        className={buttonClasses}
        disabled={disabled}
        {...rest}
      >
        {children}
      </button>
    );
  }
);

Button.displayName = 'Button';

export default Button;
