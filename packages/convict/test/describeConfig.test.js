'use strict'

const convict = require('../')

describe('convict describeConfig()', function() {
  test('lists schema leaves in order with their effective values', function() {
    const conf = convict({
      http: {
        host: {default: 'localhost', doc: 'Bind to', env: 'HOST'},
        port: {default: 80, doc: 'Port', arg: 'port'}
      },
      debug: false
    }, {env: {HOST: '0.0.0.0'}, args: ['--port', '8080']})
    conf.set('extra', 'undeclared')

    expect(conf.describeConfig()).toBe([
      '| property  | value   | doc     |',
      '| --------- | ------- | ------- |',
      '| http.host | 0.0.0.0 | Bind to |',
      '| http.port | 8080    | Port    |',
      '| debug     | false   |         |'
    ].join('\n'))

    conf.set('debug', true)
    expect(conf.describeConfig(['value', 'property'])).toContain('| true    | debug     |')
  })

  test('masks sensitive values even when unset and leaves the config alone', function() {
    const conf = convict({
      db: {
        token: {default: 'private', sensitive: true},
        missing: {default: undefined, format: String, sensitive: true}
      }
    })
    const table = conf.describeConfig()
    expect(table.match(/\[Sensitive\]/g)).toHaveLength(2)
    expect(table).not.toContain('private')
    expect(conf.get('db.token')).toBe('private')
  })

  test('can print documentation without serializing the current values', function() {
    const conf = convict({
      api: {
        default: {
          toJSON: function() {
            throw new Error('unexpected serialization')
          }
        },
        doc: 'Options'
      }
    })
    expect(conf.describeConfig(['doc', 'property'])).toBe([
      '| doc     | property |',
      '| ------- | -------- |',
      '| Options | api      |'
    ].join('\n'))
  })

  test('keeps complex values, pipes and line breaks in a single cell', function() {
    const conf = convict({
      items: {default: ['a', 'b'], doc: 'a|b\r\nsecond line'},
      options: {default: {retries: 0}},
      timeout: null
    })
    const table = conf.describeConfig()
    expect(table.split('\n')).toHaveLength(5)
    expect(table).toContain('["a","b"]')
    expect(table).toContain('{"retries":0}')
    expect(table).toContain('a\\|b\\nsecond line')
    expect(table).toContain('null')
  })

  test('keeps literal keys intact and reports missing nested values', function() {
    const conf = convict({'a.b': 'literal', server: {port: 80}})
    conf.set('server', null)
    const table = conf.describeConfig(['value'])
    expect(table).toContain('| literal   |')
    expect(table).toContain('| undefined |')
  })

  test('accepts empty schemas but requires a non-empty list of supported columns', function() {
    const conf = convict({})
    expect(conf.describeConfig(['doc'])).toBe('| doc |\n| --- |')
    const sparse = []
    sparse[1] = 'doc'
    for (const columns of ['value', [], sparse, ['property', '_format'], ['toString']]) {
      expect(() => conf.describeConfig(columns)).toThrow(/columns/)
    }
  })
})
