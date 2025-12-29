// 昵称验证工具函数

// 定义允许的字符类型：中文、英文、数字、常见符号
const VALID_CHAR_REGEX = /^[\u4e00-\u9fa5a-zA-Z0-9_\-!@#$%^&*()+=\[\]{}|;:,.<>?~` ]+$/;

// 定义特殊字符和潜在脚本注入的检测正则
const DANGEROUS_CHAR_REGEX = /<script|javascript:|onload=|onerror=|onclick=|onmouseover=|alert\(|confirm\(|prompt\(/gi;

/**
 * 验证昵称是否符合规则
 * @param {string} name - 要验证的昵称
 * @returns {object} - 返回验证结果和相关信息
 */
const validateNickname = (name) => {
  const result = {
    isValid: true,
    message: '',
    warning: ''
  };

  // 检查是否为空
  if (!name || name.trim() === '') {
    result.isValid = false;
    result.message = '昵称不能为空';
    return result;
  }

  const trimmedName = name.trim();

  // 检查长度
  if (trimmedName.length < 2) {
    result.isValid = false;
    result.message = '昵称长度至少2个字符';
    return result;
  }

  if (trimmedName.length > 20) {
    result.isValid = false;
    result.message = '昵称长度不能超过20个字符';
    return result;
  }

  // 检查是否包含危险字符
  if (DANGEROUS_CHAR_REGEX.test(trimmedName)) {
    result.isValid = false;
    result.message = '昵称包含不允许的字符';
    return result;
  }

  // 检查是否只包含允许的字符
  if (!VALID_CHAR_REGEX.test(trimmedName)) {
    result.isValid = false;
    result.message = '昵称只能包含中文、英文、数字和常见符号';
    return result;
  }

  // 检查是否全是空格或特殊符号
  const alnumRegex = /[a-zA-Z0-9\u4e00-\u9fa5]/;
  if (!alnumRegex.test(trimmedName)) {
    result.isValid = false;
    result.message = '昵称必须包含至少一个中文字符、英文字母或数字';
    return result;
  }

  // 检查是否连续特殊字符过多
  const specialCharRegex = /[_\-\!@#$%^&*()+=\[\]{}|;:,.<>?~` ]{3,}/;
  if (specialCharRegex.test(trimmedName)) {
    result.warning = '昵称中连续特殊字符较多，建议简化';
  }

  return result;
};

/**
 * 过滤和清理昵称，移除不合法的字符
 * @param {string} name - 原始昵称
 * @returns {string} - 清理后的昵称
 */
const sanitizeNickname = (name) => {
  if (!name) return '';
  
  let cleaned = name.trim();
  
  // 移除危险内容
  cleaned = cleaned.replace(DANGEROUS_CHAR_REGEX, '');
  
  // 只保留允许的字符
  cleaned = cleaned.replace(/[^\u4e00-\u9fa5a-zA-Z0-9_\-!@#$%^&*()+=\[\]{}|;:,.<>?~` ]/g, '');
  
  // 限制长度
  if (cleaned.length > 20) {
    cleaned = cleaned.substring(0, 20);
  }
  
  return cleaned;
};

/**
 * 实时输入验证，返回是否应该允许输入该字符
 * @param {string} currentValue - 当前输入框的值
 * @param {string} newChar - 新输入的字符
 * @returns {boolean} - 是否允许输入该字符
 */
const allowCharInput = (currentValue, newChar) => {
  // 如果添加新字符后长度超过限制，不允许
  if (currentValue.length >= 20) {
    return false;
  }
  
  // 测试新字符是否在允许的范围内
  const testValue = currentValue + newChar;
  return VALID_CHAR_REGEX.test(testValue);
};

export {
  validateNickname,
  sanitizeNickname,
  allowCharInput
};