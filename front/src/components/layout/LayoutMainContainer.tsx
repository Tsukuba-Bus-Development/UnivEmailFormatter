import React from 'react';

interface LayoutMainContainerProps {
  children: React.ReactNode;
}

const LayoutMainContainer: React.FC<LayoutMainContainerProps> = ({
  children,
}) => (
  <div className="visiter-main">
    <div className="main-container">
      <div className="layout-content">{children}</div>
    </div>
  </div>
);

export default LayoutMainContainer;
