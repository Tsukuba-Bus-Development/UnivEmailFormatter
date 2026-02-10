import React from 'react';
import SupportChat, { type SupportChatProps } from '../support/SupportChat';

interface LayoutFrameProps {
  children: React.ReactNode;
  className?: string;
  supportChatProps?: SupportChatProps;
}

const LayoutFrame: React.FC<LayoutFrameProps> = ({
  children,
  className = '',
  supportChatProps,
}) => (
  <div className={`visiter-layout${className ? ` ${className}` : ''}`}>
    {children}
    <SupportChat {...supportChatProps} />
  </div>
);

export default LayoutFrame;
