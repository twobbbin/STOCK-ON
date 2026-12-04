package com.stockon.common.approval;
import com.stockon.common.exception.BusinessException;
import com.stockon.common.exception.ErrorCode;
public record ApprovalRouting(String mode, String reason) {
 public static final String PREFIX = "[STOCKON:비상대결:v1] ";
 public String encode(String purpose) {
  if (purpose == null || purpose.isBlank() || purpose.stripLeading().startsWith(PREFIX.stripTrailing())) throw new BusinessException(ErrorCode.INVALID_INPUT,"기안 사유가 올바르지 않습니다.");
  String value = "EMERGENCY_PROXY".equals(mode) ? PREFIX + reason.replace('\r',' ').replace('\n',' ') + "\n" + purpose : purpose;
  if (value.codePointCount(0,value.length()) > 500) throw new BusinessException(ErrorCode.INVALID_INPUT,"기안 사유와 비상대결 사유의 합계가 저장 한도를 초과합니다.");
  return value;
 }
 public static ApprovalRouting validate(String role, String mode, String reason) {
  mode = mode == null ? "NORMAL" : mode;
  reason = reason == null ? null : reason.strip();
  if ("NORMAL".equals(mode) && (reason == null || reason.isBlank())) return new ApprovalRouting(mode,null);
  if ("EMERGENCY_PROXY".equals(mode) && "ROLE_STAFF".equals(role) && reason != null && !reason.isBlank() && reason.length() <= 500) return new ApprovalRouting(mode,reason);
  throw new BusinessException(ErrorCode.INVALID_INPUT,"결재 요청 방식 또는 비상대결 사유가 올바르지 않습니다.");
 }
}
