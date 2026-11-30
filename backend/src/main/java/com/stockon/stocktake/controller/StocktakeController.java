
package com.stockon.stocktake.controller;

import com.stockon.stocktake.dto.StocktakeRequest;
import com.stockon.stocktake.service.StocktakeService;

import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/stocktakes")
public class StocktakeController {

    private final StocktakeService stocktakeService;

    public StocktakeController(StocktakeService stocktakeService) {
        this.stocktakeService = stocktakeService;
    }

    // 실사 대상 LOT 조회
    @GetMapping("/lots")
    public ResponseEntity<?> getStocktakeLots(
        @RequestParam(required = false) Long departmentId,
        @RequestParam(required = false) String keyword
    ) {
        return ResponseEntity.ok(
            stocktakeService.getStocktakeLots(
                departmentId,
                keyword
            )
        );
    }

    // LOT 실사 및 즉시 조정
    @PostMapping("/lots/{lotId}")
    public ResponseEntity<?> processStocktake(
        @PathVariable Long lotId,
        @Valid @RequestBody StocktakeRequest request
    ) {
        return ResponseEntity
            .status(HttpStatus.CREATED)
            .body(
                stocktakeService.processStocktake(
                    lotId,
                    request
                )
            );
    }
}
