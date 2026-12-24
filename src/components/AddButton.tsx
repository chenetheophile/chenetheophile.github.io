import { useState } from 'react'
import { TransactionForm } from './TransactionForm'

/**
 * Bouton flottant « + » positionné en bas à droite de l'écran.
 * Ouvre TransactionForm en mode création via une Sheet modale.
 *
 * Requirements: 7.1
 */
export function AddButton() {
  const [open, setOpen] = useState(false)

  return (
    <>
      <button
        type="button"
        className="add-button"
        aria-label="Ajouter une transaction"
        onClick={() => setOpen(true)}
      >
        +
      </button>

      <TransactionForm
        open={open}
        onClose={() => setOpen(false)}
      />
    </>
  )
}
