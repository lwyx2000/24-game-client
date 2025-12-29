// 24点算式输入验证器

// 定义允许的字符：数字、运算符、括号
const VALID_EXPRESSION_REGEX = /^[\d\+\-\*\/\(\)\.]*$/;

// 检查表达式结构是否合理
const checkExpressionStructure = (expression) => {
  const result = {
    isValid: true,
    message: ''
  };

  // 空表达式有效（初始状态）
  if (!expression || expression.trim() === '') {
    return result;
  }

  // 检查连续的运算符（不允许两个运算符连续）
  if (/[+\-*/]{2,}/.test(expression.replace(/\s/g, ''))) {
    result.isValid = false;
    result.message = '不能有连续的运算符';
    return result;
  }

  // 检查括号是否匹配
  const cleanExp = expression.replace(/\s/g, '');
  let openParens = 0;
  for (let i = 0; i < cleanExp.length; i++) {
    if (cleanExp[i] === '(') {
      openParens++;
    } else if (cleanExp[i] === ')') {
      openParens--;
      if (openParens < 0) {
        result.isValid = false;
        result.message = '括号不匹配';
        return result;
      }
    }
  }

  if (openParens !== 0) {
    result.isValid = false;
    result.message = '括号不匹配';
    return result;
  }

  // 检查空括号
  if (/\(\)/.test(cleanExp)) {
    result.isValid = false;
    result.message = '括号内必须有内容';
    return result;
  }

  // 检查括号后是否直接跟左括号
  if (/\)\(/.test(cleanExp)) {
    result.isValid = false;
    result.message = '右括号后不能直接跟左括号';
    return result;
  }

  return result;
};

/**
 * 实时验证24点算式输入
 * @param {string} expression - 当前输入的表达式
 * @returns {object} - 验证结果
 */
const validateExpressionInput = (expression) => {
  const result = {
    isValid: true,
    message: '',
    isComplete: false,
    canSubmit: false
  };

  // 空表达式是有效的，但不能提交
  if (!expression || expression.trim() === '') {
    result.canSubmit = false;
    return result;
  }

  // 检查字符是否合法
  if (!VALID_EXPRESSION_REGEX.test(expression)) {
    result.isValid = false;
    result.message = '只能输入数字和基本运算符 (+, -, *, /, (, ))';
    return result;
  }

  // 检查表达式结构
  const structureCheck = checkExpressionStructure(expression);
  if (!structureCheck.isValid) {
    result.isValid = false;
    result.message = structureCheck.message;
    return result;
  }

  // 检查是否是完整的表达式（可以提交）
  try {
    const cleanExp = expression.replace(/（/g, '(').replace(/）/g, ')').replace(/＋/g, '+')
                               .replace(/－/g, '-').replace(/×/g, '*').replace(/÷/g, '/')
                               .replace(/。/g, '.').replace(/\s/g, '');

    if (cleanExp.length > 0) {
      // 最后一个字符不能是运算符（除非是负号）
      const lastChar = cleanExp[cleanExp.length - 1];
      if (['+', '*', '/'].includes(lastChar)) {
        result.isComplete = false;
        result.canSubmit = false;
        return result;
      }

      // 括号必须匹配
      let openParens = 0;
      for (let char of cleanExp) {
        if (char === '(') openParens++;
        if (char === ')') openParens--;
        if (openParens < 0) {
          result.isComplete = false;
          result.canSubmit = false;
          return result;
        }
      }

      if (openParens !== 0) {
        result.isComplete = false;
        result.canSubmit = false;
        return result;
      }

      // 尝试计算（不使用eval）
      const testResult = evaluateExpression(cleanExp);
      if (!isNaN(testResult) && isFinite(testResult)) {
        result.isComplete = true;
        result.canSubmit = true;
      }
    }
  } catch (error) {
    result.isValid = false;
    result.message = '表达式语法错误';
    return result;
  }

  return result;
};

/**
 * 安全地计算表达式
 * @param {string} expression - 数学表达式
 * @returns {number} - 计算结果
 */
const evaluateExpression = (expression) => {
  try {
    // 使用Function构造函数而不是eval来执行计算
    const func = new Function('return ' + expression);
    return func();
  } catch (error) {
    return NaN;
  }
};

/**
 * 过滤和清理输入，移除不合法的字符
 * @param {string} input - 原始输入
 * @returns {string} - 清理后的输入
 */
const sanitizeExpression = (input) => {
  if (!input) return '';
  
  // 只保留允许的字符
  let cleaned = input.replace(/[^\d\+\-\*\/\(\)\.]/g, '');
  
  // 替换中文符号为英文符号
  cleaned = cleaned
    .replace(/（/g, '(')
    .replace(/）/g, ')')
    .replace(/＋/g, '+')
    .replace(/－/g, '-')
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/。/g, '.')
    .replace(/\s/g, '');
  
  return cleaned;
};

/**
 * 实时字符输入验证
 * @param {string} currentExpression - 当前表达式
 * @param {string} newChar - 新输入的字符
 * @returns {boolean} - 是否允许输入该字符
 */
const allowExpressionChar = (currentExpression, newChar) => {
  // 检查字符是否合法
  if (!/[\d\+\-\*\/\(\)\.]/.test(newChar)) {
    return false;
  }

  const testExpression = currentExpression + newChar;

  // 基本的字符检查
  if (!VALID_EXPRESSION_REGEX.test(testExpression)) {
    return false;
  }

  // 清理表达式
  const cleanExp = testExpression.replace(/（/g, '(').replace(/）/g, ')').replace(/＋/g, '+')
                               .replace(/－/g, '-').replace(/×/g, '*').replace(/÷/g, '/')
                               .replace(/。/g, '.').replace(/\s/g, '');

  // 检查括号匹配
  let openParens = 0;
  for (let i = 0; i < cleanExp.length; i++) {
    if (cleanExp[i] === '(') {
      openParens++;
    } else if (cleanExp[i] === ')') {
      openParens--;
      if (openParens < 0) {
        return false;
      }
    }
  }

  // 检查空括号
  if (/\(\)/.test(cleanExp)) {
    return false;
  }

  // 检查连续的运算符（不允许两个及以上运算符连续，但允许负号）
  // 例如：2*+3 不允许，但 2*-3 允许（如果后续支持负数）
  // 暂时只禁止两个或更多运算符连续
  if (/[+\-*/]{2,}/.test(cleanExp)) {
    return false;
  }

  // 检查运算符位置
  // 运算符不能在开头（除了负号，但暂时不支持负数，所以都不允许）
  if (/[+\-*/]/.test(cleanExp[0])) {
    return false;
  }

  // 检查右括号后不能直接跟左括号（需要运算符）
  if (/\)\(/.test(cleanExp)) {
    return false;
  }

  return true;
};

export {
  validateExpressionInput,
  sanitizeExpression,
  allowExpressionChar,
  evaluateExpression
};