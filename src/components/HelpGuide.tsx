/**
 * HelpGuide — petit tutoriel statique affiché dans les Paramètres.
 * Un bouton « ? » entouré d'un cercle déplie ou replie l'explication.
 * Le contenu est découpé en sections repliables.
 */
import { useState, type ReactNode } from 'react'

function HelpSection({ title, open, children }: { title: string; open?: boolean; children: ReactNode }) {
  return (
    <details className="help-guide__section" open={open}>
      <summary>{title}</summary>
      {children}
    </details>
  )
}

export function HelpGuide() {
  const [open, setOpen] = useState(false)
  return (
    <section className="settings-section help-guide">
      <button
        type="button"
        className="help-guide__toggle"
        aria-expanded={open}
        aria-controls="help-guide-content"
        onClick={() => setOpen((v) => !v)}
      >
        <span className="help-guide__icon" aria-hidden="true">?</span>
        Comment ça marche ?
      </button>
      {open && (
        <div id="help-guide-content" className="help-guide__content">
          <HelpSection title="Mois, période et mois civil" open>
            <ul>
              <li>
                <strong>Mois civil :</strong> le mois du calendrier, du 1er au dernier jour.
              </li>
              <li>
                <strong>Mois :</strong> le nom d'un budget, par exemple « Février ». C'est ce que vous
                choisissez en haut de l'écran.
              </li>
              <li>
                <strong>Période :</strong> les dates réelles du budget de ce mois, affichées sous son nom
                (« du … au … »). Elle commence le jour où vous avez reçu le salaire du mois civil précédent
                et se termine la veille du salaire du mois. Sans salaire enregistré, elle suit le mois
                civil.
              </li>
            </ul>
            <p>
              Cochez « Salaire » quand vous ajoutez votre paie. Un salaire est rangé dans le mois civil de
              sa date. Une dépense compte dans le mois dont la période contient sa date. Un second salaire
              dans le même mois civil est traité comme un revenu normal.
            </p>
          </HelpSection>

          <HelpSection title="Quel mois est affiché">
            <p>
              Quand vous ouvrez l'application, elle affiche le mois en cours, celui dont la période inclut
              la date du jour. Exemple : votre salaire arrive le 25 de chaque mois. Si nous sommes le 10
              février, la période en cours a commencé le 25 janvier : c'est « Février » qui s'affiche.
              Une fois le salaire du 25 février enregistré, c'est « Mars » qui s'affiche à l'ouverture.
            </p>
            <p>
              Ajouter ou modifier un salaire recalcule les chiffres tout de suite, mais le mois affiché ne
              change pas tant que vous ne le changez pas avec les flèches. Le bon mois s'affichera à la
              prochaine ouverture.
            </p>
          </HelpSection>

          <HelpSection title="Comment les chiffres sont calculés">
            <ul>
              <li>
                <strong>Revenus du mois précédent :</strong> le salaire d'un mois finance le mois suivant,
                c'est donc la base de votre budget.
              </li>
              <li>
                <strong>Total des budgets de pochettes :</strong> la somme des budgets de vos pochettes actives (ce que vous avez alloué, pas ce qu'il vous reste).
              </li>
              <li>
                <strong>Marge restante :</strong> revenus du mois précédent moins dépenses du mois (de sa
                période), moins ce qu'il reste à payer dans les pochettes fixes. Sans pochette fixe, c'est
                simplement revenus moins dépenses.
              </li>
              <li>
                <strong>Plafond par jour :</strong> affiché seulement pour le mois en cours. La marge restante est divisée par les jours restants, aujourd'hui compris, et arrondi au centime
                inférieur. S'il est épuisé, « Budget épuisé » s'affiche.
              </li>
              <li>
                <strong>Solde bancaire :</strong> solde d'ouverture, plus les revenus, moins les dépenses
                du mois. Le solde d'ouverture est le solde prévisionnel du mois précédent. Le premier mois
                part du solde de départ réglé plus bas. Avant ce mois, le solde affiche « — ».
              </li>
              <li>
                <strong>Solde prévisionnel fin de mois :</strong> solde bancaire moins ce qu'il reste à
                dépenser dans chaque pochette (budget moins dépensé, jamais négatif).
              </li>
            </ul>
            <p>
              Modifier une transaction ou un budget change les soldes des mois suivants, jamais ceux des
              mois précédents.
            </p>
          </HelpSection>

          <HelpSection title="Les pochettes">
            <ul>
              <li>
                Le pourcentage est la part du budget déjà dépensée, sans plafond à 100 %. La couleur
                dépend des seuils d'alerte et de dépassement. Une pochette à budget nul avec des dépenses
                affiche « Hors budget ».
              </li>
              <li>
                Changer le budget d'une pochette s'applique au mois affiché et aux suivants, jamais aux
                mois précédents. Changer son nom s'applique à tous les mois.
              </li>
              <li>
                Supprimer une pochette la fait disparaître à partir du mois affiché. Ses dépenses de ce
                mois et des suivants passent dans « Non classé », qui n'apparaît que s'il contient des
                dépenses.
              </li>
              <li>
                Les pochettes proposées à la saisie dépendent de la date de la transaction, pas du mois
                affiché.
              </li>
            </ul>
          </HelpSection>

          <HelpSection title="Dépenses fixes">
            <ul>
              <li>
                <strong>Case « Dépense fixe » :</strong> cochez-la dans le formulaire d'une pochette
                (loyer, abonnements…) pour la déclarer comme charge fixe. Elle est décochée par défaut et
                s'applique à tous les mois où la pochette est active. « Non classé » n'est jamais une
                dépense fixe.
              </li>
              <li>
                <strong>Budget libre :</strong> revenus du mois précédent moins le total des budgets des
                pochettes fixes. C'est la part du mois qui n'est pas réservée aux charges fixes. Si les charges
                fixes dépassent les revenus, le montant passe en rouge.
              </li>
              <li>
                <strong>Marge restante :</strong> revenus du mois précédent moins toutes les dépenses du mois,
                moins ce qu'il reste à payer dans les pochettes fixes (budget moins dépensé, jamais
                négatif). C'est le chiffre qui sert à calculer le Plafond par jour.
              </li>
              <li>
                <strong>Vue du budget :</strong> quand le mois compte au moins une pochette fixe, une
                carte affiche trois barres proportionnelles aux revenus du mois précédent (barre pleine =
                tous les revenus) : charges fixes prévues, budget libre (à la suite des charges fixes) et
                marge restante (à l'intérieur du budget libre, alignée à droite).
              </li>
              <li>
                <strong>Plafond par jour :</strong> pour le mois en cours, il vaut la marge restante divisée par
                les jours restants. La carte rappelle ce montant et indique que les charges fixes sont déjà
                déduites.
              </li>
            </ul>
          </HelpSection>

          <HelpSection title="Découvert et épargne">
            <ul>
              <li>
                Vous ne pouvez modifier que l'objectif (ou l'épargne réelle) du mois affiché. Les mois
                précédents restent en lecture seule dans le graphique.
              </li>
              <li>
                Découvert : le chiffre réel est le solde prévisionnel calculé ci-dessus. La date de sortie
                prolonge la tendance des 12 derniers mois. Elle affiche « Pas de découvert » si le solde
                est positif, et « Non estimable » s'il manque des données ou si la tendance ne remonte
                pas.
              </li>
              <li>
                Épargne : vous saisissez ce que vous avez réellement épargné. Sans objectif annuel,
                l'objectif annuel vaut 12 fois l'objectif mensuel. Sans objectif mensuel, il vaut
                l'objectif annuel divisé par 12.
              </li>
              <li>
                Sur les graphiques, un point est vert si l'objectif est atteint et rouge sinon. Il est
                neutre sans objectif. Les barres en fond montrent les revenus du mois précédent.
              </li>
            </ul>
          </HelpSection>
        </div>
      )}
    </section>
  )
}