// Smoke test pour vérifier la configuration Vitest
describe('Configuration Vitest', () => {
  it('devrait fonctionner avec jsdom et jest-dom', () => {
    const div = document.createElement('div')
    div.textContent = 'Bonjour'
    document.body.appendChild(div)
    expect(div).toBeInTheDocument()
    document.body.removeChild(div)
  })
})
