package com.stockon.supplier.dto;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;

public class SupplierDto {

    @Getter
    @Setter
    public static class SaveRequest {
        @NotBlank(message = "거래처 코드는 필수입니다.")
        @Size(max = 30)
        private String code;

        @NotBlank(message = "거래처명은 필수입니다.")
        @Size(max = 100)
        private String name;


        @Size(max = 50)
        private String contactName;

        @Size(max = 30)
        private String contactPhone;





        private String status = "ACTIVE";
    }

    @Getter
    @Setter
    public static class Response {
        private String id;
        private String code;
        private String name;
        private String contactName;
        private String contactPhone;
        private String status;
    }
    @Getter @Setter
    public static class ItemRegistration {
        @jakarta.validation.constraints.NotEmpty
        private java.util.List<@jakarta.validation.constraints.NotNull @jakarta.validation.constraints.Positive Long> itemIds;
    }
    @Getter @Setter
    public static class ItemResponse {
        private Long itemId;
        private String itemCode, itemName, departmentName, unit;
        private Long departmentId;
        private java.math.BigDecimal unitPrice;
        private Boolean isActive;
    }

}
