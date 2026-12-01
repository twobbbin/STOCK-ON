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

        @Size(max = 30)
        private String businessNo;

        @Size(max = 50)
        private String contactName;

        @Size(max = 30)
        private String contactPhone;

        @Size(max = 100)
        private String email;

        @Size(max = 255)
        private String address;

        @Min(value = 0, message = "리드타임은 0 이상이어야 합니다.")
        private Integer leadTimeDays = 3;

        @Size(max = 50)
        private String category = "생활용품사업팀";

        private String status = "ACTIVE";
    }

    @Getter
    @Setter
    public static class Response {
        private String id;
        private String code;
        private String name;
        private String businessNo;
        private String contactName;
        private String contactPhone;
        private String email;
        private String address;
        private Integer leadTimeDays;
        private String category;
        private String status;
    }
}
