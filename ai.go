package main

import (
	"context"
	"encoding/json"
	"errors"
)

type Panel struct {
	Scene   string `json:"scene"`
	Caption string `json:"caption"`
	Line    string `json:"line"`
}
type Plan struct {
	Cast   string  `json:"cast"`
	Panels []Panel `json:"panels"`
}
type Lesson struct {
	Praise   string `json:"praise"`
	Tip      string `json:"tip"`
	Before   string `json:"before"`
	After    string `json:"after"`
	Exercise string `json:"exercise"`
}

func validCount(n int) bool { return n == 2 || n == 4 || n == 6 || n == 8 }
func object(keys ...string) M {
	props := M{}
	for _, k := range keys {
		props[k] = M{"type": "string"}
	}
	return M{"type": "object", "properties": props, "required": keys, "additionalProperties": false}
}
func (c client) structured(ctx context.Context, instructions string, input M, schema M, out any, refs ...[]byte) error {
	data, _ := json.Marshal(input)
	result, err := c.turn(ctx, instructions+" 모든 문장은 자연스러운 한국어로 쓰고 도구를 호출하지 말고 요청한 JSON 결과만 반환한다.", string(data), schema, refs, nil)
	if err != nil {
		return err
	}
	if json.Unmarshal([]byte(result.text), out) != nil {
		return errors.New("응답을 원고에 적용하지 못했어요. 다시 시도해 주세요.")
	}
	return nil
}
func (c client) plan(ctx context.Context, story string, n int, d Direction) (Plan, error) {
	var p Plan
	schema := object("cast", "panels")
	schema["properties"].(M)["panels"] = M{"type": "array", "items": object("scene", "caption", "line"), "minItems": n, "maxItems": n}
	err := c.structured(ctx, `당신은 웹툰 콘티 작가다. 등록된 인물의 description과 외모, 의상, 색상 설정을 우선한다. 기준 그림만 있고 설명이 없는 등록 인물의 외형은 지어내지 않는다. 등록 인물이 보이는 각 scene에는 대명사 대신 등록된 이름을 그대로 쓴다. 등록된 모든 인물을 억지로 등장시키지 않는다. 원고의 인물과 사건, 반전, 결말을 보존한다. 짧은 소재라면 핵심을 바꾸지 않고 자연스럽게 구체화한다. 긴 글은 주요 전환점에 집중한다. cast에 인물별 이름, 나이대, 헤어, 의상, 소품, 장소와 광원의 기준을 300자 이내로 정한다. panels는 요청한 컷 수에 정확히 맞춰 시간 순서대로 구성한다. 한 컷에 한 순간만. scene에는 그림으로 보이는 인물 이름, 표정, 행동, 배경과 카메라 구도를 120자 이내로 구체화한다. 원경과 근경을 변주하고 시선을 이어라. caption은 그림 아래에 실을 짧은 내레이션 한 문장(35자 이내), line은 필요할 때만 말풍선에 넣을 가장 중요한 대사 한 줄(따옴표 없이 25자 이내), 없으면 빈 문자열. 같은 내용을 반복하지 마라.`, M{"story": story, "count": n, "artDirection": d.notes()}, schema, &p)
	if err == nil && (len(p.Panels) != n || p.Cast == "") {
		err = errors.New("요청한 컷 수와 콘티가 달라요. 다시 시도해 주세요.")
	}
	return p, err
}
func (c client) coach(ctx context.Context, story, previous string, p *Plan) (Lesson, error) {
	var l Lesson
	err := c.structured(ctx, `당신은 첫 시나리오를 쓰는 사람의 따뜻하고 구체적인 개인 교사다. 해요체로 짧고 쉬운 말만 쓴다. 현재 원고와 콘티를 대조한다. praise에 특정 문구 또는 컷 번호를 언급하고 어떤 효과가 있는지 설명한다. 이전 원고가 있으면 달라진 점을 먼저 짚는다. tip에는 인물의 욕구, 방해물, 행동으로 감정 보여주기, 대화의 숨은 뜻, 장면의 인과성 중 지금 가장 필요한 한 가지를 골라 왜 중요한지 알려 준다. before에는 현재 원고에서 바꿀 짧은 연속 구절 하나를 공백, 문장부호 포함 완전히 똑같이 인용한다. after는 그 부분만 교체할 수 있게 문체와 사건을 유지한 개선 예시. exercise에는 작가가 스스로 해볼 구체적인 한 문장 쓰기 과제를 제안한다. 각 항목 110자 이내. 콘티에만 있는 내용을 원고에 이미 쓰였다고 칭찬하지 않는다.`, M{"story": story, "previous": previous, "storyboard": p}, object("praise", "tip", "before", "after", "exercise"), &l)
	return l, err
}
