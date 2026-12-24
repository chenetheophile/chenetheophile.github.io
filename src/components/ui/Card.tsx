import React from 'react'

interface CardProps {
  children: React.ReactNode
  className?: string
  /** Style inline supplémentaire (ex. pour surcharger le padding) */
  style?: React.CSSProperties
}

/**
 * Carte aux coins arrondis (border-radius: 20px) avec ombre légère.
 * Wrapper de mise en page – pas de logique métier.
 */
export function Card({ children, className = '', style }: CardProps) {
  return (
    <div
      className={`card ${className}`.trim()}
      style={style}
    >
      {children}
    </div>
  )
}
