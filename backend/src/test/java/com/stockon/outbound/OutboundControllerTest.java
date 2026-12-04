
package com.stockon.outbound;

import com.stockon.outbound.controller.OutboundController;
import com.stockon.outbound.controller.OutboundController.CurrentUser;
import com.stockon.outbound.controller.OutboundController.CurrentUserProvider;

import com.stockon.outbound.domain.OutboundStatus;

import com.stockon.outbound.dto.OutboundCreateRequest;
import com.stockon.outbound.dto.OutboundDetailResponse;
import com.stockon.outbound.dto.OutboundResponse;

import com.stockon.outbound.exception.OutboundExceptionHandler;
import com.stockon.outbound.service.OutboundService;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;

import org.mockito.ArgumentCaptor;

import org.springframework.dao.DataAccessResourceFailureException;
import org.springframework.http.MediaType;

import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import org.springframework.validation.beanvalidation.LocalValidatorFactoryBean;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

class OutboundControllerTest {

    private MockMvc mockMvc;

    private OutboundService outboundService;

    private CurrentUserProvider currentUserProvider;

    private LocalValidatorFactoryBean validator;

    private static final String BASE_URL =
            "/api/v1/outbound";

    private static final Long DEPARTMENT_ID = 1L;

    private static final Long STAFF_ID = 10L;

    private static final Long MANAGER_ID = 20L;

    private static final Long DIRECTOR_ID = 30L;

    private static final Long ADMIN_ID = 40L;

    private static final Long OUTBOUND_ID = 100L;


    // 1. 테스트 환경 설정
    @BeforeEach
    void setUp() {

        outboundService =
                mock(OutboundService.class);

        currentUserProvider =
                mock(CurrentUserProvider.class);

        OutboundController controller =
                new OutboundController(
                        outboundService,
                        currentUserProvider
                );

        validator =
                new LocalValidatorFactoryBean();

        validator.afterPropertiesSet();

        mockMvc = MockMvcBuilders
                .standaloneSetup(controller)
                .setControllerAdvice(
                        new OutboundExceptionHandler()
                )
                .setValidator(validator)
                .build();
    }


    @AfterEach
    void tearDown() {

        if (validator != null) {
            validator.close();
        }
    }


    // 2. 일반사원 인증 설정
    private void loginAsStaff() {

        when(currentUserProvider.getCurrentUser())
                .thenReturn(
                        new CurrentUser(
                                STAFF_ID,
                                DEPARTMENT_ID,
                                "ROLE_STAFF"
                        )
                );
    }


    // 3. 부서장 인증 설정
    private void loginAsManager() {

        when(currentUserProvider.getCurrentUser())
                .thenReturn(
                        new CurrentUser(
                                MANAGER_ID,
                                DEPARTMENT_ID,
                                "ROLE_MANAGER"
                        )
                );
    }


    // 4. 임원 인증 설정
    private void loginAsDirector() {

        when(currentUserProvider.getCurrentUser())
                .thenReturn(
                        new CurrentUser(
                                DIRECTOR_ID,
                                null,
                                "ROLE_DIRECTOR"
                        )
                );
    }


    // 5. 시스템 관리자 인증 설정
    private void loginAsAdmin() {

        when(currentUserProvider.getCurrentUser())
                .thenReturn(
                        new CurrentUser(
                                ADMIN_ID,
                                null,
                                "ROLE_ADMIN"
                        )
                );
    }


    // 6. 정상 출고 요청 JSON
    private String validRequestJson() {

        return """
                {
                    "usagePurpose": "생활용품 출고 요청",
                    "items": [
                        {
                            "itemId": 1,
                            "requestedQty": 30
                        },
                        {
                            "itemId": 2,
                            "requestedQty": 50
                        }
                    ]
                }
                """;
    }


    // 7. 출고 목록 응답 생성
    private OutboundResponse createResponse() {

        OutboundResponse response =
                new OutboundResponse();

        response.setOutboundId(OUTBOUND_ID);
        response.setDepartmentId(DEPARTMENT_ID);
        response.setRequesterId(STAFF_ID);

        response.setRequestNo(
                "OUT-202611-TEST001"
        );

        response.setDepartmentName(
                "생활용품사업팀"
        );

        response.setRequesterName(
                "테스트 사용자"
        );

        response.setUsagePurpose(
                "생활용품 출고 요청"
        );

        response.setStatus(
                OutboundStatus.PENDING
        );

        response.setItemCount(2);

        return response;
    }


    // 8. 출고 상세 응답 생성
    private OutboundDetailResponse createDetailResponse() {

        OutboundDetailResponse response =
                new OutboundDetailResponse();

        response.setOutboundId(OUTBOUND_ID);
        response.setDepartmentId(DEPARTMENT_ID);
        response.setRequesterId(STAFF_ID);

        response.setRequestNo(
                "OUT-202611-TEST001"
        );

        response.setDepartmentName(
                "생활용품사업팀"
        );

        response.setRequesterName(
                "테스트 사용자"
        );

        response.setUsagePurpose(
                "생활용품 출고 요청"
        );

        response.setStatus(
                OutboundStatus.PENDING
        );

        response.setItemCount(2);


        OutboundDetailResponse.ItemDetail item1 =
                new OutboundDetailResponse.ItemDetail();

        item1.setOrItemId(1L);
        item1.setItemId(1L);
        item1.setSku("TEST-001");
        item1.setItemName("테스트 품목 1");
        item1.setUnit("EA");
        item1.setRequestedQty(30);
        item1.setLots(List.of());


        OutboundDetailResponse.ItemDetail item2 =
                new OutboundDetailResponse.ItemDetail();

        item2.setOrItemId(2L);
        item2.setItemId(2L);
        item2.setSku("TEST-002");
        item2.setItemName("테스트 품목 2");
        item2.setUnit("EA");
        item2.setRequestedQty(50);
        item2.setLots(List.of());


        response.setItems(
                List.of(item1, item2)
        );

        return response;
    }


    // 테스트 1.
    // 일반사원 소속 부서 출고 목록 조회
    @Test
    void staffGetOutboundRequestsTest()
            throws Exception {

        loginAsStaff();

        when(outboundService.getOutboundRequests(
                DEPARTMENT_ID
        )).thenReturn(
                List.of(createResponse())
        );

        mockMvc.perform(
                        get(BASE_URL)
                )
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.length()").value(1))
                .andExpect(jsonPath("$.data[0].outboundId").value(100))
                .andExpect(jsonPath("$.data[0].departmentId").value(1))
                .andExpect(jsonPath("$.data[0].status").value("PENDING"))
                .andExpect(jsonPath("$.timestamp").exists());

        verify(outboundService)
                .getOutboundRequests(DEPARTMENT_ID);

        verify(outboundService, never())
                .getAllOutboundRequests();
    }


    // 테스트 2.
    // 부서장 소속 부서 출고 목록 조회
    @Test
    void managerGetOutboundRequestsTest()
            throws Exception {

        loginAsManager();

        when(outboundService.getOutboundRequests(
                DEPARTMENT_ID
        )).thenReturn(
                List.of(createResponse())
        );

        mockMvc.perform(
                        get(BASE_URL)
                )
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.length()").value(1));

        verify(outboundService)
                .getOutboundRequests(DEPARTMENT_ID);

        verify(outboundService, never())
                .getAllOutboundRequests();
    }


    // 테스트 3.
    // 임원 전체 부서 출고 목록 조회
    @Test
    void directorGetAllOutboundRequestsTest()
            throws Exception {

        loginAsDirector();

        when(outboundService.getAllOutboundRequests())
                .thenReturn(
                        List.of(createResponse())
                );

        mockMvc.perform(
                        get(BASE_URL)
                )
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.length()").value(1));

        verify(outboundService)
                .getAllOutboundRequests();

        verify(outboundService, never())
                .getOutboundRequests(anyLong());
    }


    // 테스트 4.
    // 출고 상세 조회
    @Test
    void getOutboundDetailTest()
            throws Exception {

        loginAsStaff();

        when(outboundService.getOutboundDetail(
                OUTBOUND_ID,
                DEPARTMENT_ID
        )).thenReturn(
                createDetailResponse()
        );

        mockMvc.perform(
                        get(BASE_URL + "/{id}", OUTBOUND_ID)
                )
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.outboundId").value(100))
                .andExpect(jsonPath("$.data.status").value("PENDING"))
                .andExpect(jsonPath("$.data.items.length()").value(2))
                .andExpect(jsonPath("$.data.items[0].requestedQty").value(30))
                .andExpect(jsonPath("$.data.items[1].requestedQty").value(50));

        verify(outboundService)
                .getOutboundDetail(
                        OUTBOUND_ID,
                        DEPARTMENT_ID
                );

        verify(outboundService, never())
                .getAllOutboundDetail(anyLong());
    }


    // 테스트 5.
    // 복수 품목 출고 요청 등록
    @Test
    void createOutboundRequestTest()
            throws Exception {

        loginAsStaff();

        when(outboundService.createOutboundRequest(
                eq(DEPARTMENT_ID),
                eq(STAFF_ID),
                any(OutboundCreateRequest.class)
        )).thenReturn(
                createDetailResponse()
        );

        mockMvc.perform(
                        post(BASE_URL)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(validRequestJson())
                )
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.data.outboundId").value(100))
                .andExpect(jsonPath("$.data.status").value("PENDING"))
                .andExpect(jsonPath("$.data.items.length()").value(2))
                .andExpect(jsonPath("$.message").value("출고 요청 등록 성공"))
                .andExpect(jsonPath("$.timestamp").exists());


        ArgumentCaptor<OutboundCreateRequest> captor =
                ArgumentCaptor.forClass(
                        OutboundCreateRequest.class
                );

        verify(outboundService)
                .createOutboundRequest(
                        eq(DEPARTMENT_ID),
                        eq(STAFF_ID),
                        captor.capture()
                );

        OutboundCreateRequest request =
                captor.getValue();

        assertEquals(
                "생활용품 출고 요청",
                request.getUsagePurpose()
        );

        assertEquals(
                2,
                request.getItems().size()
        );

        assertEquals(
                1L,
                request.getItems().get(0).getItemId()
        );

        assertEquals(
                30,
                request.getItems().get(0).getRequestedQty()
        );

        assertEquals(
                2L,
                request.getItems().get(1).getItemId()
        );

        assertEquals(
                50,
                request.getItems().get(1).getRequestedQty()
        );
    }


    // 테스트 6.
    // 본인 출고 요청 취소
    @Test
    void cancelOutboundRequestTest()
            throws Exception {

        loginAsStaff();

        mockMvc.perform(
                        patch(
                                BASE_URL + "/{id}/cancel",
                                OUTBOUND_ID
                        )
                )
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success").value(true))
                .andExpect(jsonPath("$.message").value("출고 요청 취소 성공"))
                .andExpect(jsonPath("$.timestamp").exists());

        verify(outboundService)
                .cancelOutboundRequest(
                        OUTBOUND_ID,
                        STAFF_ID
                );
    }


    // 테스트 7.
    // 출고 목적 미입력
    @Test
    void emptyUsagePurposeTest()
            throws Exception {

        loginAsStaff();

        String requestJson = """
                {
                    "usagePurpose": "",
                    "items": [
                        {
                            "itemId": 1,
                            "requestedQty": 30
                        }
                    ]
                }
                """;

        mockMvc.perform(
                        post(BASE_URL)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(requestJson)
                )
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.success").value(false))
                .andExpect(jsonPath("$.message").isNotEmpty());

        verifyNoInteractions(outboundService);
    }


    // 테스트 8.
    // 출고 품목 미입력
    @Test
    void emptyItemsTest()
            throws Exception {

        loginAsStaff();

        String requestJson = """
                {
                    "usagePurpose": "출고 테스트",
                    "items": []
                }
                """;

        mockMvc.perform(
                        post(BASE_URL)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(requestJson)
                )
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.success").value(false))
                .andExpect(jsonPath("$.message").isNotEmpty());

        verifyNoInteractions(outboundService);
    }


    // 테스트 9.
    // 잘못된 출고 수량
    @Test
    void invalidRequestedQuantityTest()
            throws Exception {

        loginAsStaff();

        String requestJson = """
                {
                    "usagePurpose": "출고 테스트",
                    "items": [
                        {
                            "itemId": 1,
                            "requestedQty": 0
                        }
                    ]
                }
                """;

        mockMvc.perform(
                        post(BASE_URL)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(requestJson)
                )
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.success").value(false))
                .andExpect(jsonPath("$.message").isNotEmpty());

        verifyNoInteractions(outboundService);
    }


    // 테스트 10.
    // 중복 품목 요청
    @Test
    void duplicateItemRequestTest()
            throws Exception {

        loginAsStaff();

        String requestJson = """
                {
                    "usagePurpose": "중복 품목 출고 테스트",
                    "items": [
                        {
                            "itemId": 1,
                            "requestedQty": 30
                        },
                        {
                            "itemId": 1,
                            "requestedQty": 50
                        }
                    ]
                }
                """;

        when(outboundService.createOutboundRequest(
                eq(DEPARTMENT_ID),
                eq(STAFF_ID),
                any(OutboundCreateRequest.class)
        )).thenThrow(
                new IllegalArgumentException(
                        "중복된 출고 품목입니다."
                )
        );

        mockMvc.perform(
                        post(BASE_URL)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(requestJson)
                )
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.success").value(false))
                .andExpect(jsonPath("$.message").value(
                        "중복된 출고 품목입니다."
                ));

        verify(outboundService)
                .createOutboundRequest(
                        eq(DEPARTMENT_ID),
                        eq(STAFF_ID),
                        any(OutboundCreateRequest.class)
                );
    }


    // 테스트 11.
    // 잘못된 JSON 형식
    @Test
    void invalidJsonTest()
            throws Exception {

        loginAsStaff();

        String invalidJson =
                "{\"usagePurpose\": ";

        mockMvc.perform(
                        post(BASE_URL)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(invalidJson)
                )
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.success").value(false))
                .andExpect(jsonPath("$.message").value(
                        "요청 JSON 형식이 올바르지 않습니다."
                ));

        verifyNoInteractions(outboundService);
    }


    // 테스트 12.
    // 잘못된 URL ID 형식
    @Test
    void invalidOutboundIdTypeTest()
            throws Exception {

        loginAsStaff();

        mockMvc.perform(
                        get(BASE_URL + "/abc")
                )
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.success").value(false))
                .andExpect(jsonPath("$.message").value(
                        "요청 파라미터 형식이 올바르지 않습니다."
                ));

        verifyNoInteractions(outboundService);
    }


    // 테스트 13.
    // 인증 사용자 정보 없음
    @Test
    void unauthenticatedUserTest()
            throws Exception {

        when(currentUserProvider.getCurrentUser())
                .thenReturn(null);

        mockMvc.perform(
                        get(BASE_URL)
                )
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.success").value(false))
                .andExpect(jsonPath("$.message").value(
                        "로그인이 필요합니다."
                ));

        verifyNoInteractions(outboundService);
    }


    // 테스트 14.
    // 시스템 관리자 접근 제한
    @Test
    void adminAccessDeniedTest()
            throws Exception {

        loginAsAdmin();

        mockMvc.perform(
                        get(BASE_URL)
                )
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.success").value(false))
                .andExpect(jsonPath("$.message").value(
                        "출고 기능 접근 권한이 없습니다."
                ));

        verifyNoInteractions(outboundService);
    }


    // 테스트 15.
    // 임원 출고 요청 등록 제한
    @Test
    void directorCreateAccessDeniedTest()
            throws Exception {

        loginAsDirector();

        mockMvc.perform(
                        post(BASE_URL)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(validRequestJson())
                )
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.success").value(false))
                .andExpect(jsonPath("$.message").value(
                        "출고 요청 및 취소 권한이 없습니다."
                ));

        verifyNoInteractions(outboundService);
    }


    // 테스트 16.
    // 임원 출고 요청 취소 제한
    @Test
    void directorCancelAccessDeniedTest()
            throws Exception {

        loginAsDirector();

        mockMvc.perform(
                        patch(
                                BASE_URL + "/{id}/cancel",
                                OUTBOUND_ID
                        )
                )
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.success").value(false))
                .andExpect(jsonPath("$.message").value(
                        "출고 요청 및 취소 권한이 없습니다."
                ));

        verifyNoInteractions(outboundService);
    }


    // 테스트 17.
    // 소속 부서 정보 없음
    @Test
    void missingDepartmentTest()
            throws Exception {

        when(currentUserProvider.getCurrentUser())
                .thenReturn(
                        new CurrentUser(
                                STAFF_ID,
                                null,
                                "ROLE_STAFF"
                        )
                );

        mockMvc.perform(
                        get(BASE_URL)
                )
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.success").value(false))
                .andExpect(jsonPath("$.message").value(
                        "유효한 소속 부서가 없습니다."
                ));

        verifyNoInteractions(outboundService);
    }


    // 테스트 18.
    // 가용 재고 부족
    @Test
    void insufficientStockTest()
            throws Exception {

        loginAsStaff();

        when(outboundService.createOutboundRequest(
                eq(DEPARTMENT_ID),
                eq(STAFF_ID),
                any(OutboundCreateRequest.class)
        )).thenThrow(
                new IllegalStateException(
                        "가용 재고가 부족합니다."
                )
        );

        mockMvc.perform(
                        post(BASE_URL)
                                .contentType(MediaType.APPLICATION_JSON)
                                .content(validRequestJson())
                )
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.success").value(false))
                .andExpect(jsonPath("$.message").value(
                        "가용 재고가 부족합니다."
                ));

        verify(outboundService)
                .createOutboundRequest(
                        eq(DEPARTMENT_ID),
                        eq(STAFF_ID),
                        any(OutboundCreateRequest.class)
                );
    }


    // 테스트 19.
    // 승인된 문서 취소 제한
    @Test
    void approvedOutboundCancelTest()
            throws Exception {

        loginAsStaff();

        doThrow(
                new IllegalStateException(
                        "PENDING 상태의 출고 요청만 취소할 수 있습니다."
                )
        ).when(outboundService)
                .cancelOutboundRequest(
                        OUTBOUND_ID,
                        STAFF_ID
                );

        mockMvc.perform(
                        patch(
                                BASE_URL + "/{id}/cancel",
                                OUTBOUND_ID
                        )
                )
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.success").value(false))
                .andExpect(jsonPath("$.message").value(
                        "PENDING 상태의 출고 요청만 취소할 수 있습니다."
                ));

        verify(outboundService)
                .cancelOutboundRequest(
                        OUTBOUND_ID,
                        STAFF_ID
                );
    }


    // 테스트 20.
    // 데이터베이스 오류 응답
    @Test
    void databaseErrorTest()
            throws Exception {

        loginAsStaff();

        when(outboundService.getOutboundRequests(
                DEPARTMENT_ID
        )).thenThrow(
                new DataAccessResourceFailureException(
                        "TEST_DATABASE_INTERNAL_ERROR"
                )
        );

        mockMvc.perform(
                        get(BASE_URL)
                )
                .andExpect(status().isInternalServerError())
                .andExpect(jsonPath("$.success").value(false))
                .andExpect(jsonPath("$.message").value(
                        "데이터베이스 처리 중 오류가 발생했습니다."
                ))
                .andExpect(jsonPath("$.timestamp").exists());

        verify(outboundService)
                .getOutboundRequests(DEPARTMENT_ID);
    }
}
