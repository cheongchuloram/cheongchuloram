package com.syu.ccer.service;

public class KakaoApiQuotaExceededException extends IllegalStateException {
	public KakaoApiQuotaExceededException(String message) {
		super(message);
	}
}
