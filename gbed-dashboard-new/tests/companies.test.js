import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { companyById, companyOf, groupCompanies, menuCompanies } from '../src/config/companies.js'

describe('group companies', () => {
  it('lists every company once, with the parent first', () => {
    assert.equal(menuCompanies[0].name, 'Patel Group')
    assert.deepEqual(menuCompanies.filter((c) => c.parent).map((c) => c.id), ['group'])
    assert.deepEqual(menuCompanies.map((c) => c.id).sort(), groupCompanies.map((c) => c.id).sort())
  })

  it('tells AI which Patel Group it is, within the length the server keeps', () => {
    assert.match(companyById.group.aiName, /Patel Infrastructure/)
    assert.ok(companyById.group.aiName.length <= 80)
  })

  it('still gives posts without a company to Patel Infrastructure', () => assert.equal(companyOf({}), 'pil'))
})
