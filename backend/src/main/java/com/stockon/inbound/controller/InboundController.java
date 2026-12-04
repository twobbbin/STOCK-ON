
package com.stockon.inbound.controller;

import com.stockon.inbound.dto.InboundCompleteRequest;
import com.stockon.inbound.service.InboundService;

import jakarta.validation.Valid;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.HashMap;
import java.util.Map;

@RestController
@RequestMapping("/api/inbounds")
public class InboundController {

    private final InboundService inboundService;

    public InboundController(InboundService inboundService) {
        this.inboundService = inboundService;
    }

    @GetMapping("/approved-purchases")
    public ResponseEntity<?> getApprovedPurchases() {
        return ResponseEntity.ok(
            inboundService.getApprovedPurchases()
        );
    }

    @GetMapping("/purchases/{purchaseId}")
    public ResponseEntity<?> getPurchaseDetail(
        @PathVariable Long purchaseId
    ) {
        return ResponseEntity.ok(
            inboundService.getPurchaseDetail(purchaseId)
        );
    }

    @PostMapping("/purchases/{purchaseId}/complete")
    public ResponseEntity<?> completeInbound(
        @PathVariable Long purchaseId,
        @Valid @RequestBody InboundCompleteRequest request
    ) {

        Map<String, Object> result =
            inboundService.completeInbound(purchaseId, request);

        return ResponseEntity
            .status(HttpStatus.CREATED)
            .body(result);
    }
}
