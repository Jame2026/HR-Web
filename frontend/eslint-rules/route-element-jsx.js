
function getKeyName(key) {
  if (!key) return null
  if (key.type === 'Identifier') return key.name
  if (key.type === 'Literal') return String(key.value)
  return null
}

function isJsxLike(node) {
  if (!node) return false
  switch (node.type) {
    case 'JSXElement':
    case 'JSXFragment':
      return true
    case 'Literal':
      return node.value === null
    case 'ConditionalExpression':
      return isJsxLike(node.consequent) && isJsxLike(node.alternate)
    case 'LogicalExpression':
      return isJsxLike(node.right)
    case 'CallExpression': {
      return true
    }
    default:
      return false
  }
}

function getSuggestedName(node, sourceCode) {
  if (!node) return 'Component'
  if (node.type === 'Identifier') return node.name
  if (node.type === 'MemberExpression') {
    return sourceCode.getText(node)
  }
  return 'Component'
}

export default {
  rules: {
    'route-element-jsx': {
      meta: {
        type: 'problem',
        docs: {
          description:
            'Require RouteObject.element to be JSX (e.g. <Comp />), not a component reference.',
        },
        schema: [],
        messages: {
          mustBeJsx:
            '`element` must be JSX (e.g. `<{{name}} />`). You likely meant to render the component, not pass it.',
        },
      },
      create(context) {
        const sourceCode = context.sourceCode

        return {
          Property(node) {
            const keyName = getKeyName(node.key)
            if (keyName !== 'element') return
            if (node.computed) return

            if (isJsxLike(node.value)) return

            const suggested = getSuggestedName(node.value, sourceCode)
            context.report({
              node: node.value,
              messageId: 'mustBeJsx',
              data: { name: suggested },
            })
          },
        }
      },
    },
  },
}

