package com.stockon.common.security;
import com.stockon.common.exception.BusinessException;
import com.stockon.common.exception.ErrorCode;
import com.stockon.user.domain.Role;
import org.springframework.security.core.context.SecurityContextHolder;
public final class InventoryAccess {
    private InventoryAccess() {}
    public static CustomUserDetails manager() {
        var auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth == null || !(auth.getPrincipal() instanceof CustomUserDetails actor)
            || actor.getRole() != Role.ROLE_MANAGER || actor.getDepartmentId() == null)
            throw new BusinessException(ErrorCode.ACCESS_DENIED);
        return actor;
    }
    public static void own(Object department) {
        var actor = manager();
        if (!(department instanceof Number n) || n.longValue() != actor.getDepartmentId())
            throw new BusinessException(ErrorCode.ACCESS_DENIED);
    }
}
