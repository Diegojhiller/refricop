import React from 'react';
import { Snowflake } from 'lucide-react';

const BrandMark = ({ size = 16 }) => (
  <span className="brand-mark">
    <span className="brand-mark-icon"><Snowflake size={size} color="white" /></span>
    <span className="brand-mark-text">REFRI<span>COP</span></span>
  </span>
);

export default BrandMark;
