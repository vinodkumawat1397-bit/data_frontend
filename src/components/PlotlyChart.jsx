import React, { useEffect, useRef } from 'react';
import Plotly from 'plotly.js-dist-min';
import { useApp } from '../context/AppContext';

export default function PlotlyChart({ data, layout = {}, config = {}, className = '', style = { height: 340 } }) {
  const containerRef = useRef(null);
  const { darkMode } = useApp();

  useEffect(() => {
    const el = containerRef.current;
    if (!el || !data || data.length === 0) return;

    const mergedLayout = {
      autosize: true,
      paper_bgcolor: 'rgba(0,0,0,0)',
      plot_bgcolor: 'rgba(0,0,0,0)',
      font: {
        color: darkMode ? '#e2e8f0' : '#1e293b',
        family: 'Inter, system-ui, sans-serif',
        size: 12,
      },
      margin: { t: 40, r: 24, b: 48, l: 56 },
      xaxis: {
        gridcolor: darkMode ? '#1e293b' : '#e2e8f0',
        zerolinecolor: darkMode ? '#334155' : '#cbd5e1',
        ...(layout.xaxis || {}),
      },
      yaxis: {
        gridcolor: darkMode ? '#1e293b' : '#e2e8f0',
        zerolinecolor: darkMode ? '#334155' : '#cbd5e1',
        ...(layout.yaxis || {}),
      },
      ...layout,
    };

    const mergedConfig = {
      responsive: true,
      displaylogo: false,
      modeBarButtonsToAdd: ['downloadImage'],
      toImageButtonOptions: {
        format: 'png',
        filename: (layout?.title?.text || layout?.title || 'chart').toString().replace(/\s+/g, '_').toLowerCase(),
        height: 600,
        width: 1000,
        scale: 2,
      },
      ...config,
    };

    Plotly.react(el, data, mergedLayout, mergedConfig);

    const handleResize = () => {
      if (containerRef.current) Plotly.Plots.resize(containerRef.current);
    };
    window.addEventListener('resize', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
    };
  }, [data, layout, config, darkMode]);

  useEffect(() => {
    return () => {
      if (containerRef.current) Plotly.purge(containerRef.current);
    };
  }, []);

  return <div ref={containerRef} className={`w-full ${className}`} style={style} />;
}
