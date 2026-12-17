/**
 * Helper to get the approximate coordinates of the caret in a textarea.
 */
export const getCaretCoordinates = (element, position) => {
  const { scrollLeft, scrollTop } = element;
  
  // Create a temporary span to measure text width
  const div = document.createElement('div');
  const style = window.getComputedStyle(element);
  
  // Clone all relevant styles
  [
    'fontFamily', 'fontSize', 'fontWeight', 'fontStyle', 'letterSpacing',
    'textTransform', 'wordSpacing', 'textIndent', 'whiteSpace', 'wordBreak',
    'paddingLeft', 'paddingTop', 'paddingRight', 'paddingBottom',
    'marginLeft', 'marginTop', 'marginRight', 'marginBottom',
    'borderLeftWidth', 'borderTopWidth', 'borderRightWidth', 'borderBottomWidth',
    'lineHeight', 'width'
  ].forEach(prop => {
    div.style[prop] = style[prop];
  });

  div.style.position = 'absolute';
  div.style.visibility = 'hidden';
  div.style.whiteSpace = 'pre-wrap';
  div.style.wordWrap = 'break-word';
  div.style.overflow = 'hidden';

  const textBefore = element.value.substring(0, position);
  div.textContent = textBefore;
  
  const span = document.createElement('span');
  span.textContent = element.value.substring(position) || '.';
  div.appendChild(span);
  
  document.body.appendChild(div);
  const { offsetLeft, offsetTop } = span;
  document.body.removeChild(div);
  
  return {
    left: offsetLeft - scrollLeft,
    top: offsetTop - scrollTop
  };
};
