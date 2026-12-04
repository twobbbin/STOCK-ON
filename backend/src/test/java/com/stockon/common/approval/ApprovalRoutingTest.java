package com.stockon.common.approval;
import org.junit.jupiter.api.Test;
import static org.junit.jupiter.api.Assertions.*;
import com.stockon.common.exception.BusinessException;
class ApprovalRoutingTest {
 @Test void normalDefault(){assertEquals("NORMAL",ApprovalRouting.validate("ROLE_STAFF",null,null).mode());}
 @Test void emergency(){assertEquals("부서 관리자 연차",ApprovalRouting.validate("ROLE_STAFF","EMERGENCY_PROXY"," 부서 관리자 연차 ").reason());}
 @Test void missingReason(){assertThrows(BusinessException.class,()->ApprovalRouting.validate("ROLE_STAFF","EMERGENCY_PROXY"," "));}
 @Test void managerCannotRequestEmergency(){assertThrows(BusinessException.class,()->ApprovalRouting.validate("ROLE_MANAGER","EMERGENCY_PROXY","연차"));}
 @Test void invalidMode(){assertThrows(BusinessException.class,()->ApprovalRouting.validate("ROLE_STAFF","OTHER",null));}
}
