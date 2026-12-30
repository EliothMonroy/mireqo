/* global __dirname */
const { defineConfig } = require('eslint/config');
const expo = require('eslint-config-expo/flat');
const path = require('node:path');

const boundaryRule = {
  meta: {
    type: 'problem',
    schema: [],
    messages: {
      boundary:
        'Import violates architecture.md: {{from}} cannot depend on {{to}}.',
    },
  },
  create(context) {
    const root = path.join(__dirname, 'src');
    const source = path.relative(root, context.filename).split(path.sep);
    function check(node) {
      if (typeof node.value !== 'string') return;
      const value = node.value;
      const target = value.startsWith('@/')
        ? path.join(root, value.slice(2))
        : value.startsWith('.')
          ? path.resolve(path.dirname(context.filename), value)
          : null;
      const parts = target ? path.relative(root, target).split(path.sep) : [];
      const [from, feature] = source;
      const [to, targetFeature] = parts;
      const shared = ['domain', 'data', 'ui'];
      const forbidden =
        (shared.includes(from) &&
          ['features', 'app', 'bootstrap'].includes(to)) ||
        (from === 'features' &&
          (['app', 'bootstrap'].includes(to) ||
            (to === 'features' && feature !== targetFeature))) ||
        (from === 'domain' &&
          (target
            ? !['domain', 'text'].includes(to)
            : /^(react($|\/)|react-native($|[-\/])|expo($|[-\/])|@expo\/|@react-native\/|@tanstack\/react-query|node:)/.test(
                value,
              ))) ||
        (from === 'ui' && to === 'data') ||
        (from === 'data' && to === 'ui');
      if (forbidden)
        context.report({
          node,
          messageId: 'boundary',
          data: { from, to: target ? parts.join('/') : value },
        });
    }
    return {
      ImportDeclaration: (node) => check(node.source),
      ExportNamedDeclaration: (node) => node.source && check(node.source),
      ExportAllDeclaration: (node) => check(node.source),
      ImportExpression: (node) => check(node.source),
      CallExpression: (node) => {
        if (node.callee.name === 'require' && node.arguments[0])
          check(node.arguments[0]);
      },
    };
  },
};

// What a person reads or hears is in src/text, once for each language.
const textProps =
  /^(accessibilityHint|accessibilityLabel|aria-label|busyLabel|doneLabel|label|message|placeholder|subtitle|title)$/;
const textRule = {
  meta: {
    type: 'problem',
    schema: [],
    messages: {
      text: 'Put "{{text}}" into src/text, in every language, and use it from there.',
    },
  },
  create(context) {
    const reported = new Set();
    function report(node, text) {
      if (reported.has(node)) return;
      reported.add(node);
      context.report({ node, messageId: 'text', data: { text: text.trim() } });
    }
    // The parts of an expression that can become its text.
    function check(node) {
      if (!node) return;
      if (node.type === 'JSXExpressionContainer') check(node.expression);
      else if (node.type === 'ConditionalExpression') {
        check(node.consequent);
        check(node.alternate);
      } else if (node.type === 'LogicalExpression') {
        check(node.left);
        check(node.right);
      } else if (node.type === 'AssignmentPattern') check(node.right);
      else if (node.type === 'Identifier') {
        // A constant that was given its text above.
        let scope = context.sourceCode.getScope(node);
        while (scope && !scope.set.has(node.name)) scope = scope.upper;
        const definition = scope?.set.get(node.name).defs[0]?.node;
        if (
          definition?.type === 'VariableDeclarator' &&
          definition.id.type === 'Identifier'
        )
          check(definition.init);
      } else if (node.type === 'TemplateLiteral') {
        const text = node.quasis.map(({ value }) => value.cooked).join('…');
        if (/\p{L}/u.test(text)) report(node, text);
      } else if (typeof node.value === 'string' && /\p{L}/u.test(node.value))
        report(node, node.value);
    }
    // Elsewhere, a sentence. Errors for developers and SQL are not texts.
    function sentence(node, text) {
      const { parent } = node;
      if (
        /^[A-Z“¡¿][\p{Ll}’]*,? \p{L}/u.test(text) &&
        !(parent.type === 'NewExpression' && parent.callee.name === 'Error') &&
        // These have been checked above.
        !textProps.test(parent.key?.name ?? parent.name?.name)
      )
        report(node, text);
    }
    return {
      JSXText: (node) =>
        /\p{L}/u.test(node.value) &&
        node.value.trim() !== 'MIREQO' &&
        report(node, node.value),
      // What stands between two tags.
      JSXExpressionContainer: (node) =>
        node.parent.type !== 'JSXAttribute' && check(node),
      JSXAttribute: (node) =>
        textProps.test(node.name.name) && check(node.value),
      Property: (node) => textProps.test(node.key.name) && check(node.value),
      Literal: (node) =>
        typeof node.value === 'string' && sentence(node, node.value),
      TemplateLiteral: (node) => sentence(node, node.quasis[0].value.cooked),
    };
  },
};

module.exports = defineConfig([
  expo,
  {
    ignores: ['android/**', 'ios/**', '.expo/**', 'dist/**'],
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    plugins: {
      mireqo: { rules: { boundaries: boundaryRule, text: textRule } },
    },
    rules: {
      'mireqo/boundaries': 'error',
      // metro.config.cjs leaves react-native-worklets out of the app. Metro stops
      // the build when something must have it; these could fail silently instead.
      'no-restricted-syntax': [
        'error',
        {
          selector: String.raw`Literal[value=/^(react-native-(worklets|reanimated)|@expo\u002Fui)($|\u002F)/], ExpressionStatement[directive="worklet"]`,
          message:
            'This needs react-native-worklets, or may do less without it, and Mireqo leaves that package out of the app. Read "Worklets" in architecture.md first.',
        },
      ],
    },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/text/**', 'src/test/**', '**/*.test.*', '**/__mocks__/**'],
    rules: { 'mireqo/text': 'error' },
  },
]);
